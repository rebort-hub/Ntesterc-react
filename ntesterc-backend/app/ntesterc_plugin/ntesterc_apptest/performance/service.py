# -*- coding: utf-8 -*-
# @author: ntesterc

import json
from datetime import datetime
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..device.crud import AppDeviceCRUD
from ..engine.constants import ConnectionStatus
from ..engine.performance_sampler import PerformanceSampler
from .crud import AppPerformanceCRUD
from .schema import (
    AppPerformanceCreateSchema,
    AppPerformanceOutSchema,
    AppPerformanceQueryParam,
    AppPerformanceUpdateSchema,
)


class AppPerformanceService:
    """性能会话服务"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return AppPerformanceOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppPerformanceCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="性能会话不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppPerformanceQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await AppPerformanceCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppPerformanceOutSchema,
        )
        result["items"] = [
            AppPerformanceOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppPerformanceCreateSchema) -> dict:
        obj = await AppPerformanceCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建性能会话失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppPerformanceUpdateSchema) -> dict:
        exist = await AppPerformanceCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="性能会话不存在")
        obj = await AppPerformanceCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新性能会话失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await AppPerformanceCRUD(auth).delete_obj_crud(ids=ids)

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
        row = await AppPerformanceCRUD(auth).get_obj_by_id_crud(id=id)
        if not row:
            raise CustomException(msg="性能会话不存在")
        device = await cls._load_device(auth, row.device_id)
        await AppPerformanceCRUD(auth).update(
            id=id,
            data={
                "session_status": "running",
                "started_at": datetime.now(),
                "finished_at": None,
                "metrics_json": None,
            },
        )
        await AppDeviceCRUD(auth).update(
            id=device.id,
            data={"connection_status": ConnectionStatus.BUSY.value, "session_task_id": f"perf-{id}"},
        )
        row = await AppPerformanceCRUD(auth).get_obj_by_id_crud(id=id)
        return cls._out(row)

    @classmethod
    async def sample_service(cls, auth: AuthSchema, id: int) -> dict:
        row = await AppPerformanceCRUD(auth).get_obj_by_id_crud(id=id)
        if not row:
            raise CustomException(msg="性能会话不存在")
        device = await cls._load_device(auth, row.device_id)
        sampler = PerformanceSampler()
        point = await sampler.sample(
            platform=row.platform,
            udid=device.udid,
            package_name=row.package_name,
        )
        history: list[dict] = []
        if row.metrics_json:
            try:
                parsed = json.loads(row.metrics_json)
                if isinstance(parsed, list):
                    history = parsed
            except json.JSONDecodeError:
                history = []
        history.append({**point, "ts": datetime.now().isoformat()})
        await AppPerformanceCRUD(auth).update(
            id=id,
            data={"metrics_json": json.dumps(history, ensure_ascii=False)[:16000]},
        )
        row = await AppPerformanceCRUD(auth).get_obj_by_id_crud(id=id)
        return {"sample": point, "session": cls._out(row)}

    @classmethod
    async def stop_service(cls, auth: AuthSchema, id: int) -> dict:
        row = await AppPerformanceCRUD(auth).get_obj_by_id_crud(id=id)
        if not row:
            raise CustomException(msg="性能会话不存在")
        await AppPerformanceCRUD(auth).update(
            id=id,
            data={"session_status": "done", "finished_at": datetime.now()},
        )
        if row.device_id:
            await AppDeviceCRUD(auth).update(
                id=row.device_id,
                data={"connection_status": ConnectionStatus.ONLINE.value, "session_task_id": None},
            )
        row = await AppPerformanceCRUD(auth).get_obj_by_id_crud(id=id)
        return cls._out(row)
