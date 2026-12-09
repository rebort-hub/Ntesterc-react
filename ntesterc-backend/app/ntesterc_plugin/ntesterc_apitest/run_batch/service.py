# @author: ntesterc

import uuid
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..environment.crud import ApiAutoEnvironmentCRUD
from ..project.crud import ApiAutoProjectCRUD
from .crud import ApiAutoRunBatchCRUD, ApiAutoRunBatchExecutionCRUD
from .executor import execute_batch_execution, schedule_batch_execution
from .schema import (
    ApiAutoRunBatchCreateSchema,
    ApiAutoRunBatchExecutionOutSchema,
    ApiAutoRunBatchExecutionQueryParam,
    ApiAutoRunBatchOutSchema,
    ApiAutoRunBatchQueryParam,
    ApiAutoRunBatchRunSchema,
    ApiAutoRunBatchUpdateSchema,
)


class ApiAutoRunBatchService:
    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoRunBatchOutSchema.model_validate(obj).model_dump()

    @staticmethod
    def _exec_out(obj: Any) -> dict:
        return ApiAutoRunBatchExecutionOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoRunBatchCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="批量作业不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls, auth: AuthSchema, search: ApiAutoRunBatchQueryParam | None = None
    ) -> list[dict]:
        rows = await ApiAutoRunBatchCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"updated_time": "desc"}],
        )
        return [cls._out(row) for row in rows]

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoRunBatchCreateSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        payload = data.model_copy()
        if not payload.code:
            payload.code = f"BATCH-{data.project_id}-{uuid.uuid4().hex[:8]}"
        exist = await ApiAutoRunBatchCRUD(auth).get(project_id=data.project_id, code=payload.code)
        if exist:
            raise CustomException(msg="同一项目下作业编码已存在")
        obj = await ApiAutoRunBatchCRUD(auth).create_obj_crud(data=payload)
        if not obj:
            raise CustomException(msg="创建批量作业失败")
        from .scheduler import sync_batch_schedule

        if payload.schedule_config:
            sync_batch_schedule(obj.id, payload.schedule_config)
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoRunBatchUpdateSchema) -> dict:
        exist = await ApiAutoRunBatchCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="批量作业不存在")
        check_code = (data.code or "").strip() or exist.code
        other = await ApiAutoRunBatchCRUD(auth).get(project_id=data.project_id, code=check_code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下作业编码已存在")
        obj = await ApiAutoRunBatchCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新批量作业失败")
        from .scheduler import sync_batch_schedule

        sync_batch_schedule(obj.id, data.schedule_config if isinstance(data.schedule_config, dict) else None)
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        from .scheduler import sync_batch_schedule

        for batch_id in ids:
            sync_batch_schedule(batch_id, None)
        await ApiAutoRunBatchCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def _create_execution(
        cls,
        auth: AuthSchema,
        *,
        batch: Any,
        data: ApiAutoRunBatchRunSchema,
    ) -> dict:
        environment_id = data.environment_id or batch.environment_id
        if environment_id is not None:
            env = await ApiAutoEnvironmentCRUD(auth).get_obj_by_id_crud(id=environment_id)
            if not env or env.project_id != batch.project_id:
                raise CustomException(msg="环境不存在或不属于当前项目")

        items = batch.items if isinstance(batch.items, list) else []
        enabled_items = [x for x in items if isinstance(x, dict) and x.get("enabled", True) is not False]
        row = await ApiAutoRunBatchExecutionCRUD(auth).create_row(
            project_id=batch.project_id,
            batch_id=batch.id,
            environment_id=environment_id,
            run_status="pending",
            progress=0,
            total_items=len(enabled_items),
            passed_items=0,
            failed_items=0,
            runtime_overrides=data.runtime_overrides,
        )
        if not row:
            raise CustomException(msg="创建执行实例失败")
        return {"execution_id": row.id, "execution": cls._exec_out(row)}

    @classmethod
    async def run_service(cls, auth: AuthSchema, batch_id: int, data: ApiAutoRunBatchRunSchema) -> dict:
        batch = await ApiAutoRunBatchCRUD(auth).get_obj_by_id_crud(id=batch_id)
        if not batch:
            raise CustomException(msg="批量作业不存在")
        from ..governance.gate import validate_batch_publish_gate

        await validate_batch_publish_gate(
            auth,
            project_id=batch.project_id,
            items=batch.items if isinstance(batch.items, list) else [],
            batch_status=batch.batch_status,
            publish_gate=getattr(batch, "publish_gate", True),
            from_invoke=getattr(data, "from_invoke", False),
        )
        created = await cls._create_execution(auth, batch=batch, data=data)
        execution_id = int(created["execution_id"])
        user_id = auth.user.id if auth.user else None

        if data.distributed:
            from ..worker_node.service import ApiAutoWorkerNodeService

            dispatch_kwargs = dict(
                auth=auth,
                project_id=batch.project_id,
                execution_id=execution_id,
                batch_id=batch.id,
                environment_id=data.environment_id or batch.environment_id,
                runtime_overrides=data.runtime_overrides,
            )

            async def _dispatch_distributed() -> None:
                try:
                    await ApiAutoWorkerNodeService.distributed_batch_service(**dispatch_kwargs)
                except Exception:
                    from app.ntesterc_core.ntesterc_logging import log

                    log.exception("分布式批量作业派发失败 execution_id=%s", execution_id)

            if data.async_mode:
                import asyncio

                asyncio.create_task(_dispatch_distributed())
                return {
                    "execution_id": execution_id,
                    "run_status": "pending",
                    "async": True,
                    "distributed": True,
                    "execution": created["execution"],
                }

            worker_result = await ApiAutoWorkerNodeService.distributed_batch_service(**dispatch_kwargs)
            detail = await cls.get_execution_detail_service(auth, execution_id)
            return {
                "execution_id": execution_id,
                "async": False,
                "distributed": True,
                "execution": detail,
                "worker": worker_result,
            }

        if data.async_mode:
            schedule_batch_execution(execution_id, user_id=user_id)
            return {
                "execution_id": execution_id,
                "run_status": "pending",
                "async": True,
                "execution": created["execution"],
            }
        await execute_batch_execution(execution_id, user_id=user_id)
        detail = await cls.get_execution_detail_service(auth, execution_id)
        return {"execution_id": execution_id, "async": False, "execution": detail}

    @classmethod
    async def cancel_execution_service(cls, auth: AuthSchema, execution_id: int) -> dict:
        row = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_by_id_crud(execution_id)
        if not row:
            raise CustomException(msg="执行记录不存在")
        if row.run_status in {"passed", "failed", "cancelled"}:
            return cls._exec_out(row)
        updated = await ApiAutoRunBatchExecutionCRUD(auth).update_row(row, cancel_requested=True)
        await auth.db.commit()
        if row.worker_node_id:
            from ..run_coordinator.dispatcher import propagate_cancel

            await propagate_cancel(auth, execution_id)
        return cls._exec_out(updated)

    @classmethod
    async def get_execution_detail_service(cls, auth: AuthSchema, execution_id: int) -> dict:
        row = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_by_id_crud(execution_id)
        if not row:
            raise CustomException(msg="执行记录不存在")
        return cls._exec_out(row)

    @classmethod
    async def get_execution_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoRunBatchExecutionQueryParam | None = None,
        limit: int = 50,
    ) -> list[dict]:
        rows = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"id": "desc"}],
        )
        return [cls._exec_out(row) for row in list(rows)[:limit]]

    @classmethod
    async def get_execution_progress_service(cls, auth: AuthSchema, execution_id: int) -> dict:
        detail = await cls.get_execution_detail_service(auth, execution_id)
        summary = detail.get("result_summary") if isinstance(detail.get("result_summary"), dict) else {}
        return {
            "execution_id": detail.get("id"),
            "run_status": detail.get("run_status"),
            "progress": detail.get("progress"),
            "total_items": detail.get("total_items"),
            "passed_items": detail.get("passed_items"),
            "failed_items": detail.get("failed_items"),
            "passed": detail.get("run_status") == "passed",
            "cancel_requested": detail.get("cancel_requested"),
            "result_summary": summary,
        }
