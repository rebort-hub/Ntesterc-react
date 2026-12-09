# -*- coding: utf-8 -*-
# @author: ntesterc

import json
from datetime import datetime
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..device.crud import AppDeviceCRUD
from ..engine.constants import ConnectionStatus
from ..engine.network_probe import NetworkCaptureProbe
from .crud import AppNetworkCaptureCRUD
from .schema import (
    AppNetworkCaptureCreateSchema,
    AppNetworkCaptureOutSchema,
    AppNetworkCaptureQueryParam,
    AppNetworkCaptureUpdateSchema,
)


class AppNetworkCaptureService:
    """抓包会话服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return AppNetworkCaptureOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppNetworkCaptureCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="抓包会话不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppNetworkCaptureQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await AppNetworkCaptureCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppNetworkCaptureOutSchema,
        )
        result["items"] = [
            AppNetworkCaptureOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppNetworkCaptureCreateSchema) -> dict:
        obj = await AppNetworkCaptureCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建抓包会话失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppNetworkCaptureUpdateSchema) -> dict:
        exist = await AppNetworkCaptureCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="抓包会话不存在")
        if exist.capture_status == "running":
            raise CustomException(msg="运行中的会话不可编辑")
        obj = await AppNetworkCaptureCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新抓包会话失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        for row_id in ids:
            row = await AppNetworkCaptureCRUD(auth).get_obj_by_id_crud(id=row_id)
            if row and row.capture_status == "running":
                raise CustomException(msg=f"会话 {row.name} 运行中，无法删除")
        await AppNetworkCaptureCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def _load_device(cls, auth: AuthSchema, device_id: int | None):
        if not device_id:
            raise CustomException(msg="请先绑定设备")
        device = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=device_id)
        if not device:
            raise CustomException(msg="设备不存在")
        return device

    @classmethod
    async def start_service(cls, auth: AuthSchema, id: int) -> dict:
        row = await AppNetworkCaptureCRUD(auth).get_obj_by_id_crud(id=id)
        if not row:
            raise CustomException(msg="抓包会话不存在")
        if row.capture_status == "running":
            raise CustomException(msg="会话已在运行")
        device = await cls._load_device(auth, row.device_id)
        probe = NetworkCaptureProbe()
        probe_result = await probe.start(platform=row.platform, udid=device.udid)
        if not probe_result.get("ok"):
            raise CustomException(msg=probe_result.get("message", "启动抓包失败"))
        await AppNetworkCaptureCRUD(auth).update(
            id=id,
            data={
                "capture_status": "running",
                "started_at": datetime.now(),
                "finished_at": None,
                "summary_json": None,
                "request_count": 0,
            },
        )
        await AppDeviceCRUD(auth).update(
            id=device.id,
            data={"connection_status": ConnectionStatus.BUSY.value, "session_task_id": f"capture-{id}"},
        )
        row = await AppNetworkCaptureCRUD(auth).get_obj_by_id_crud(id=id)
        return cls._out(row)

    @classmethod
    async def stop_service(cls, auth: AuthSchema, id: int) -> dict:
        row = await AppNetworkCaptureCRUD(auth).get_obj_by_id_crud(id=id)
        if not row:
            raise CustomException(msg="抓包会话不存在")
        device = await cls._load_device(auth, row.device_id)
        probe = NetworkCaptureProbe()
        probe_result = await probe.stop(
            platform=row.platform,
            udid=device.udid,
            filter_host=row.filter_host,
        )
        summary = json.dumps(probe_result, ensure_ascii=False)[:16000]
        await AppNetworkCaptureCRUD(auth).update(
            id=id,
            data={
                "capture_status": "done",
                "finished_at": datetime.now(),
                "summary_json": summary,
                "request_count": int(probe_result.get("matched_lines") or 0),
            },
        )
        if row.device_id:
            await AppDeviceCRUD(auth).update(
                id=row.device_id,
                data={"connection_status": ConnectionStatus.ONLINE.value, "session_task_id": None},
            )
        row = await AppNetworkCaptureCRUD(auth).get_obj_by_id_crud(id=id)
        return cls._out(row)
