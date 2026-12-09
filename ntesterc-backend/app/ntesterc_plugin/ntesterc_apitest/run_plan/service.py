# @author: ntesterc

import uuid
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from ..run_batch.crud import ApiAutoRunBatchCRUD
from .crud import ApiAutoRunPlanCRUD, ApiAutoRunPlanExecutionCRUD
from .executor import execute_plan_execution, schedule_plan_execution
from .schema import (
    ApiAutoRunPlanCreateSchema,
    ApiAutoRunPlanExecutionOutSchema,
    ApiAutoRunPlanExecutionQueryParam,
    ApiAutoRunPlanOutSchema,
    ApiAutoRunPlanQueryParam,
    ApiAutoRunPlanRunSchema,
    ApiAutoRunPlanUpdateSchema,
)


class ApiAutoRunPlanService:
    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoRunPlanOutSchema.model_validate(obj).model_dump()

    @staticmethod
    def _exec_out(obj: Any) -> dict:
        return ApiAutoRunPlanExecutionOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoRunPlanCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="执行计划不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(cls, auth: AuthSchema, search: ApiAutoRunPlanQueryParam | None = None) -> list[dict]:
        rows = await ApiAutoRunPlanCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"updated_time": "desc"}],
        )
        return [cls._out(row) for row in rows]

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoRunPlanCreateSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        batch = await ApiAutoRunBatchCRUD(auth).get_obj_by_id_crud(id=data.batch_id)
        if not batch or batch.project_id != data.project_id:
            raise CustomException(msg="关联批量作业不存在")
        payload = data.model_copy()
        if not payload.code:
            payload.code = f"PLAN-{data.project_id}-{uuid.uuid4().hex[:8]}"
        exist = await ApiAutoRunPlanCRUD(auth).get(project_id=data.project_id, code=payload.code)
        if exist:
            raise CustomException(msg="同一项目下计划编码已存在")
        obj = await ApiAutoRunPlanCRUD(auth).create_obj_crud(data=payload)
        if not obj:
            raise CustomException(msg="创建执行计划失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoRunPlanUpdateSchema) -> dict:
        exist = await ApiAutoRunPlanCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="执行计划不存在")
        check_code = (data.code or "").strip() or exist.code
        other = await ApiAutoRunPlanCRUD(auth).get(project_id=data.project_id, code=check_code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下计划编码已存在")
        obj = await ApiAutoRunPlanCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新执行计划失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoRunPlanCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def run_service(cls, auth: AuthSchema, plan_id: int, data: ApiAutoRunPlanRunSchema) -> dict:
        plan = await ApiAutoRunPlanCRUD(auth).get_obj_by_id_crud(id=plan_id)
        if not plan:
            raise CustomException(msg="执行计划不存在")
        row = await ApiAutoRunPlanExecutionCRUD(auth).create_row(
            project_id=plan.project_id,
            plan_id=plan.id,
            run_status="pending",
            progress=0,
        )
        if not row:
            raise CustomException(msg="创建计划执行实例失败")
        execution_id = row.id
        user_id = auth.user.id if auth.user else None
        if data.async_mode:
            schedule_plan_execution(execution_id, user_id=user_id)
            return {
                "execution_id": execution_id,
                "run_status": "pending",
                "async": True,
                "execution": cls._exec_out(row),
            }
        await execute_plan_execution(execution_id, user_id=user_id)
        detail = await cls.get_execution_detail_service(auth, execution_id)
        return {"execution_id": execution_id, "async": False, "execution": detail}

    @classmethod
    async def get_execution_detail_service(cls, auth: AuthSchema, execution_id: int) -> dict:
        row = await ApiAutoRunPlanExecutionCRUD(auth).get_obj_by_id_crud(execution_id)
        if not row:
            raise CustomException(msg="计划执行记录不存在")
        return cls._exec_out(row)

    @classmethod
    async def get_execution_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoRunPlanExecutionQueryParam | None = None,
        limit: int = 50,
    ) -> list[dict]:
        rows = await ApiAutoRunPlanExecutionCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"id": "desc"}],
        )
        return [cls._exec_out(row) for row in list(rows)[:limit]]

    @classmethod
    async def get_execution_progress_service(cls, auth: AuthSchema, execution_id: int) -> dict:
        detail = await cls.get_execution_detail_service(auth, execution_id)
        return {
            "execution_id": detail.get("id"),
            "run_status": detail.get("run_status"),
            "progress": detail.get("progress"),
            "passed": detail.get("run_status") == "passed",
            "environment_results": detail.get("environment_results"),
        }
