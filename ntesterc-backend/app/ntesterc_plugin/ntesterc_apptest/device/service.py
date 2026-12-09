# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..agent.node_tunnel_manager import agent_node_manager
from ..engine.constants import ConnectionStatus
from ..engine.driver_transport import probe_driver_for_extra
from ..engine.execution_engines import parse_device_extra
from ..engine.registry import DeviceDriverRegistry
from .crud import AppDeviceCRUD
from .schema import (
    AppDeviceCreateSchema,
    AppDeviceDiscoverSchema,
    AppDeviceDriverProbeSchema,
    AppDeviceOutSchema,
    AppDeviceQueryParam,
    AppDeviceUpdateSchema,
)


class AppDeviceService:
    """设备管理服务"""

    @staticmethod
    def _parse_agent_fields(obj: Any) -> dict[str, Any]:
        extra: dict[str, Any] = {}
        if isinstance(obj, dict):
            raw = obj.get("extra_config")
            info = obj.get("device_info")
        else:
            raw = getattr(obj, "extra_config", None)
            info = getattr(obj, "device_info", None)
        if raw:
            if isinstance(raw, dict):
                extra = raw
            else:
                try:
                    parsed = json.loads(raw)
                    if isinstance(parsed, dict):
                        extra = parsed
                except (json.JSONDecodeError, TypeError):
                    extra = {}
        info = info if isinstance(info, dict) else {}
        agent_host_id = extra.get("agentHostId")
        try:
            agent_host_id = int(agent_host_id) if agent_host_id is not None else None
        except (TypeError, ValueError):
            agent_host_id = None
        stream_mode = extra.get("streamMode") or info.get("streamMode")
        return {"agent_host_id": agent_host_id, "stream_mode": stream_mode}

    @classmethod
    def _out(cls, obj: Any) -> dict:
        if isinstance(obj, dict):
            data = dict(obj)
        else:
            data = AppDeviceOutSchema.model_validate(obj).model_dump()
        data.update(cls._parse_agent_fields(obj if not isinstance(obj, dict) else obj))
        return data

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="设备不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppDeviceQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await AppDeviceCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppDeviceOutSchema,
        )
        result["items"] = [cls._out(item) for item in result["items"]]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppDeviceCreateSchema) -> dict:
        exist = await AppDeviceCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="设备编码已存在")
        obj = await AppDeviceCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建设备失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppDeviceUpdateSchema) -> dict:
        exist = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="设备不存在")
        other = await AppDeviceCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="设备编码已存在")
        obj = await AppDeviceCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新设备失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await AppDeviceCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def discover_service(cls, auth: AuthSchema, data: AppDeviceDiscoverSchema) -> dict:
        discovered = await DeviceDriverRegistry.discover_all(data.platforms)
        registered: list[dict] = []
        for item in discovered:
            row = {
                "platform": item.platform,
                "udid": item.udid,
                "device_name": item.device_name,
                "device_kind": item.device_kind,
                "connection_status": item.connection_status,
                "host": item.host,
                "port": item.port,
                "extra": item.extra,
            }
            if data.auto_register:
                code = f"{item.platform}_{item.udid}"[:64]
                exist = await AppDeviceCRUD(auth).get(project_id=data.project_id, code=code)
                if not exist:
                    payload = AppDeviceCreateSchema(
                        project_id=data.project_id,
                        name=item.device_name or item.udid,
                        code=code,
                        platform=item.platform,
                        device_kind=item.device_kind,
                        udid=item.udid,
                        device_name=item.device_name,
                        host=item.host,
                        port=item.port,
                    )
                    created = await AppDeviceCRUD(auth).create_obj_crud(data=payload)
                    if created:
                        row["registered_id"] = created.id
            registered.append(row)
        return {"total": len(registered), "items": registered}

    @classmethod
    async def refresh_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="设备不存在")

        agent_host_id = cls._parse_agent_fields(obj).get("agent_host_id")
        if agent_host_id:
            online = agent_node_manager.is_node_online(int(agent_host_id))
            streaming = agent_node_manager.is_streaming(str(id))
            patch: dict[str, Any] = {
                "last_seen_at": datetime.now() if online else obj.last_seen_at,
            }
            if obj.connection_status != ConnectionStatus.BUSY.value:
                patch["connection_status"] = (
                    ConnectionStatus.ONLINE.value if online else ConnectionStatus.OFFLINE.value
                )
            await AppDeviceCRUD(auth).update(id=id, data=patch)
            obj = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=id)
            return {
                "health": {"ok": online, "via": "agent", "streaming": streaming},
                "device": cls._out(obj),
            }

        driver = DeviceDriverRegistry.get(obj.platform)
        result = await driver.health_check(
            udid=obj.udid,
            host=obj.host,
            port=obj.port,
            wda_port=obj.wda_port,
        )
        patch = {
            "connection_status": result.get("connection_status")
            or (ConnectionStatus.ONLINE.value if result.get("ok") else ConnectionStatus.OFFLINE.value),
            "last_seen_at": datetime.now() if result.get("ok") else obj.last_seen_at,
        }
        if result.get("os_version"):
            patch["os_version"] = result["os_version"]
        await AppDeviceCRUD(auth).update(id=id, data=patch)
        obj = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=id)
        return {"health": result, "device": cls._out(obj)}

    @classmethod
    async def release_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="设备不存在")
        await AppDeviceCRUD(auth).update(
            id=id,
            data={
                "session_task_id": None,
                "connection_status": ConnectionStatus.ONLINE.value
                if obj.connection_status == ConnectionStatus.BUSY.value
                else obj.connection_status,
            },
        )
        obj = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=id)
        return cls._out(obj)

    @classmethod
    def _merge_driver_probe_extra(cls, data: AppDeviceDriverProbeSchema, device_row: Any | None) -> dict[str, Any]:
        extra: dict[str, Any] = {}
        if device_row is not None:
            extra.update(parse_device_extra(device_row))
        if data.driver_transport:
            extra["driverTransport"] = data.driver_transport.strip()
        if data.appium_server:
            extra["appiumServer"] = data.appium_server.strip()
        if data.aitest_server:
            extra["aitestServer"] = data.aitest_server.strip()
        if data.hypium_server:
            extra["hypiumServer"] = data.hypium_server.strip()
        if data.execution_engine:
            extra["executionEngine"] = data.execution_engine.strip()
        return extra

    @classmethod
    async def probe_driver_service(cls, auth: AuthSchema, data: AppDeviceDriverProbeSchema) -> dict:
        device_row = None
        if data.device_id is not None:
            device_row = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=data.device_id)
            if not device_row:
                raise CustomException(msg="设备不存在")
        platform = data.platform
        if device_row is not None:
            platform = device_row.platform
        extra = cls._merge_driver_probe_extra(data, device_row)
        result = await probe_driver_for_extra(
            extra,
            platform=platform,
            engine=data.execution_engine or extra.get("executionEngine"),
        )
        return {
            "ok": bool(result.get("ok")),
            "transport": result.get("transport"),
            "endpoint": result.get("endpoint"),
            "message": str(result.get("message") or ""),
            "status_code": result.get("status_code"),
            "detail": result.get("detail"),
        }

    @classmethod
    async def get_catalog_filters_service(cls, auth: AuthSchema, project_id: int) -> dict:
        crud = AppDeviceCRUD(auth)
        search = {"project_id": ("eq", project_id)}
        devices = await crud.get_obj_list_crud(search=search, order_by=[{"name": "asc"}])

        brands: set[str] = set()
        os_versions: set[str] = set()
        resolutions: set[str] = set()

        for item in devices:
            if item.brand:
                brands.add(item.brand.strip())
            if item.os_version:
                os_versions.add(str(item.os_version).strip())
            info = item.device_info if isinstance(item.device_info, dict) else {}
            display = info.get("display")
            if display:
                resolutions.add(str(display).strip())

        return {
            "brands": sorted(brands, key=str.lower),
            "os_versions": sorted(os_versions, key=str.lower),
            "resolutions": sorted(resolutions, key=str.lower),
        }
