# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..device.crud import AppDeviceCRUD
from ..engine.adb_driver import AdbDeviceDriver
from ..engine.constants import AppPlatform, ConnectionStatus
from .crud import AppMonkeyTaskCRUD
from .schema import (
    AppMonkeyTaskCreateSchema,
    AppMonkeyTaskOutSchema,
    AppMonkeyTaskQueryParam,
    AppMonkeyTaskUpdateSchema,
)


class AppMonkeyTaskService:
    """Monkey 测试服务"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return AppMonkeyTaskOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppMonkeyTaskCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="Monkey 任务不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppMonkeyTaskQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await AppMonkeyTaskCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppMonkeyTaskOutSchema,
        )
        result["items"] = [
            AppMonkeyTaskOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppMonkeyTaskCreateSchema) -> dict:
        exist = await AppMonkeyTaskCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="任务编码已存在")
        obj = await AppMonkeyTaskCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建 Monkey 任务失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppMonkeyTaskUpdateSchema) -> dict:
        exist = await AppMonkeyTaskCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="Monkey 任务不存在")
        if exist.task_status == "running":
            raise CustomException(msg="运行中的任务不可编辑")
        obj = await AppMonkeyTaskCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新 Monkey 任务失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        for task_id in ids:
            obj = await AppMonkeyTaskCRUD(auth).get_obj_by_id_crud(id=task_id)
            if obj and obj.task_status == "running":
                raise CustomException(msg=f"任务 {obj.name} 运行中，无法删除")
        await AppMonkeyTaskCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def start_service(cls, auth: AuthSchema, id: int) -> dict:
        task = await AppMonkeyTaskCRUD(auth).get_obj_by_id_crud(id=id)
        if not task:
            raise CustomException(msg="Monkey 任务不存在")
        if task.task_status == "running":
            raise CustomException(msg="任务已在运行")
        if not task.device_id:
            raise CustomException(msg="请先绑定设备")
        device = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=task.device_id)
        if not device:
            raise CustomException(msg="绑定设备不存在")

        await AppMonkeyTaskCRUD(auth).update(
            id=id,
            data={
                "task_status": "running",
                "progress": 0,
                "started_at": datetime.now(),
                "finished_at": None,
                "result_summary": None,
            },
        )
        await AppDeviceCRUD(auth).update(
            id=device.id,
            data={
                "connection_status": ConnectionStatus.BUSY.value,
                "session_task_id": str(id),
            },
        )

        result: dict[str, Any]
        if task.platform == AppPlatform.ANDROID.value:
            driver = AdbDeviceDriver()
            result = await driver.run_monkey(
                udid=device.udid,
                package_name=task.package_name,
                event_count=task.event_count,
                throttle_ms=task.throttle_ms,
                seed=task.seed,
            )
        else:
            result = {
                "ok": False,
                "message": f"平台 {task.platform} 的 Monkey 执行器尚未实现，请先使用 Android",
            }

        task_status = "passed" if result.get("ok") else "failed"
        summary = json.dumps(result, ensure_ascii=False)[:8000]
        progress = 100 if task_status in ("passed", "failed") else 0
        await AppMonkeyTaskCRUD(auth).update(
            id=id,
            data={
                "task_status": task_status,
                "progress": progress,
                "finished_at": datetime.now(),
                "result_summary": summary,
            },
        )
        await AppDeviceCRUD(auth).update(
            id=device.id,
            data={
                "connection_status": ConnectionStatus.ONLINE.value,
                "session_task_id": None,
            },
        )
        task = await AppMonkeyTaskCRUD(auth).get_obj_by_id_crud(id=id)
        return cls._out(task)

    @classmethod
    async def stop_service(cls, auth: AuthSchema, id: int) -> dict:
        task = await AppMonkeyTaskCRUD(auth).get_obj_by_id_crud(id=id)
        if not task:
            raise CustomException(msg="Monkey 任务不存在")
        if task.task_status != "running":
            raise CustomException(msg="任务未在运行")
        await AppMonkeyTaskCRUD(auth).update(
            id=id,
            data={
                "task_status": "cancelled",
                "finished_at": datetime.now(),
                "result_summary": json.dumps({"ok": False, "message": "用户取消"}, ensure_ascii=False),
            },
        )
        if task.device_id:
            await AppDeviceCRUD(auth).update(
                id=task.device_id,
                data={"connection_status": ConnectionStatus.ONLINE.value, "session_task_id": None},
            )
        task = await AppMonkeyTaskCRUD(auth).get_obj_by_id_crud(id=id)
        return cls._out(task)

    @classmethod
    async def status_service(cls, auth: AuthSchema, id: int) -> dict:
        task = await AppMonkeyTaskCRUD(auth).get_obj_by_id_crud(id=id)
        if not task:
            raise CustomException(msg="Monkey 任务不存在")
        return {
            "id": task.id,
            "task_status": task.task_status,
            "progress": task.progress,
            "started_at": task.started_at,
            "finished_at": task.finished_at,
            "result_summary": task.result_summary,
        }
