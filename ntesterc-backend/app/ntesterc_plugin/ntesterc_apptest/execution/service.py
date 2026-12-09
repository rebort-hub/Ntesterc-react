# -*- coding: utf-8 -*-
# @author: ntesterc

import json
from datetime import datetime
from typing import Any

from redis.asyncio import Redis
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..case.crud import AppCaseCRUD
from ..device.crud import AppDeviceCRUD
from ..engine.constants import ConnectionStatus
from ..engine.execution_engines import (
    AppExecutionEngine,
    engine_label,
    resolve_execution_engine,
)
from ..engine.flow_normalizer import extract_runner_steps_from_flow
from ..engine.step_execute import run_steps_with_engine
from ..engine.step_runner import AppStepRunner
from ..report.execution_report import ensure_execution_report
from .crud import AppExecutionCRUD
from .schema import (
    AppExecutionCreateSchema,
    AppExecutionOutSchema,
    AppExecutionQueryParam,
    AppExecutionRunSchema,
    AppExecutionUpdateSchema,
)


class AppExecutionService:
    """执行记录服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return AppExecutionOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppExecutionCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="执行记录不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppExecutionQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await AppExecutionCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppExecutionOutSchema,
        )
        result["items"] = [
            AppExecutionOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppExecutionCreateSchema) -> dict:

        obj = await AppExecutionCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建执行记录失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppExecutionUpdateSchema) -> dict:
        exist = await AppExecutionCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="执行记录不存在")
        obj = await AppExecutionCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新执行记录失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int], *, permanent: bool = False) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        crud = AppExecutionCRUD(auth)
        if permanent:
            await crud.delete_obj_crud(ids=ids)
            return
        for exec_id in ids:
            obj = await crud.get_obj_by_id_crud(id=exec_id)
            if not obj:
                continue
            if obj.run_status in ("running", "pending"):
                raise CustomException(msg="执行中的记录不能删除，请等待结束后再操作")
        await crud.recycle_obj_crud(ids=ids)

    @classmethod
    async def restore_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppExecutionCRUD(auth).restore_obj_crud(id=id)
        if not obj:
            raise CustomException(msg="执行记录不存在或不在回收站")
        return cls._out(obj)

    @staticmethod
    def _resolve_steps(app_row: Any, flow_data: str | None, runner: AppStepRunner) -> list[dict[str, Any]]:
        if flow_data:
            steps = extract_runner_steps_from_flow(flow_data)
            if steps:
                return steps
            raise CustomException(msg="编排步骤为空，请先添加并保存步骤")
        steps = runner.parse_steps(app_row.steps_json)
        if not steps:
            raise CustomException(msg="用例无步骤，请先在编排页保存步骤")
        return steps

    @classmethod
    async def run_service(
        cls,
        auth: AuthSchema,
        data: AppExecutionRunSchema,
        redis: Redis | None = None,
    ) -> dict:
        case = await AppCaseCRUD(auth).get_obj_by_id_crud(id=data.case_id)
        if not case or case.project_id != data.project_id:
            raise CustomException(msg="用例不存在")
        device = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=data.device_id)
        if not device or device.project_id != data.project_id:
            raise CustomException(msg="设备不存在")
        if case.platform != device.platform:
            raise CustomException(msg="用例与设备平台不一致")
        if device.connection_status == ConnectionStatus.BUSY.value:
            raise CustomException(msg="设备忙碌中，请稍后再试")

        probe_runner = AppStepRunner()
        steps = cls._resolve_steps(case, data.flow_data, probe_runner)
        engine = resolve_execution_engine(
            platform=case.platform,
            requested=data.execution_engine,
            device=device,
        )

        exec_name = (data.name or case.name).strip() or case.name
        obj = await AppExecutionCRUD(auth).create_obj_crud(
            data=AppExecutionCreateSchema(
                project_id=data.project_id,
                name=exec_name,
                platform=case.platform,
                device_id=device.id,
                case_id=case.id,
                run_status="running",
            )
        )
        if not obj:
            raise CustomException(msg="创建执行记录失败")

        exec_id = obj.id
        await AppExecutionCRUD(auth).update(
            id=exec_id,
            data={"started_at": datetime.now(), "progress": 5},
        )
        await AppDeviceCRUD(auth).update(
            id=device.id,
            data={"connection_status": ConnectionStatus.BUSY.value, "session_task_id": str(exec_id)},
        )

        run_status = "failed"
        result: dict[str, Any] = {
            "ok": False,
            "steps": [],
            "total": len(steps),
            "passed": 0,
            "failed": 0,
        }
        try:

            async def on_step(done: int, total: int, _entry: dict[str, Any]) -> None:
                progress = min(95, int(5 + (done / max(total, 1)) * 90))
                await AppExecutionCRUD(auth).update(id=exec_id, data={"progress": progress})

            result = await run_steps_with_engine(
                engine,
                auth=auth,
                redis=redis,
                device=device,
                app_row=case,
                platform=case.platform,
                udid=device.udid,
                package_name=case.package_name,
                steps=steps,
                on_step=on_step,
            )
            result["engine"] = engine.value
            result["engine_label"] = engine_label(engine)
            run_status = "passed" if result.get("ok") else "failed"
        except Exception as exc:
            step_logs = result.get("steps") if isinstance(result.get("steps"), list) else []
            result = {
                "ok": False,
                "steps": step_logs,
                "message": str(exc),
                "total": len(steps),
                "passed": sum(1 for x in step_logs if x.get("ok")),
                "failed": sum(1 for x in step_logs if not x.get("ok")),
            }
            run_status = "failed"
        finally:
            summary = json.dumps(result, ensure_ascii=False)
            await AppExecutionCRUD(auth).update(
                id=exec_id,
                data={
                    "run_status": run_status,
                    "progress": 100,
                    "finished_at": datetime.now(),
                    "result_summary": summary,
                },
            )
            await AppDeviceCRUD(auth).update(
                id=device.id,
                data={"connection_status": ConnectionStatus.ONLINE.value, "session_task_id": None},
            )

        obj = await AppExecutionCRUD(auth).get_obj_by_id_crud(id=exec_id)
        if obj:
            await ensure_execution_report(auth, execution=obj)
        return cls._out(obj)
