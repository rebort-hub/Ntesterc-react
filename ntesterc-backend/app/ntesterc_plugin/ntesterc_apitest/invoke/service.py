# @author: ntesterc
"""CI/Jenkins 对外 Invoke API"""

from __future__ import annotations

import secrets
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from ..project.global_config_model import ApiAutoGlobalConfigModel
from ..run_log.runtime_service import ApiAutoRuntimeService


class ApiAutoInvokeService:
    """对外执行入口（Token 鉴权，无需用户登录）。"""

    @classmethod
    async def _auth_from_db(cls, db: AsyncSession, project_id: int, token: str | None) -> AuthSchema:
        if not token or not token.strip():
            raise CustomException(msg="缺少 invoke token")
        project = await ApiAutoProjectCRUD(AuthSchema(db=db, check_data_scope=False)).get_obj_by_id_crud(
            id=project_id
        )
        if not project:
            raise CustomException(msg="项目不存在")
        sql = select(ApiAutoGlobalConfigModel).where(
            ApiAutoGlobalConfigModel.project_id == project_id,
            ApiAutoGlobalConfigModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        row = result.scalar_one_or_none()
        settings = row.settings if row and isinstance(row.settings, dict) else {}
        expected = str(settings.get("invoke_token") or "")
        enabled = bool(settings.get("invoke_enabled", True))
        if not enabled:
            raise CustomException(msg="Invoke API 未启用")
        if not expected or not secrets.compare_digest(expected, token.strip()):
            raise CustomException(msg="Invoke token 无效")
        return AuthSchema(db=db, user=None, check_data_scope=False)

    @classmethod
    async def handle_invoke_service(
        cls,
        db: AsyncSession,
        *,
        project_id: int,
        token: str | None,
        opt: str,
        target_id: int | None = None,
        environment_id: int | None = None,
        extra_vars: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        auth = await cls._auth_from_db(db, project_id, token)
        operation = (opt or "").strip().lower()
        if operation in {"ping", "health"}:
            return {"ok": True, "service": "ntesterc_apitest_invoke"}
        if operation in {"runstatus", "progress", "status", "run_log"}:
            if target_id is None:
                raise CustomException(msg="查询进度需要 target_id（run_log_id）")
            from ..run_log.service import ApiAutoRunLogService

            log = await ApiAutoRunLogService.get_detail_service(auth, int(target_id))
            if log.get("project_id") != project_id:
                raise CustomException(msg="执行记录不属于当前项目")
            snapshot = log.get("response_snapshot") if isinstance(log.get("response_snapshot"), dict) else {}
            return {
                "run_log_id": log.get("id"),
                "run_status": log.get("run_status"),
                "run_type": log.get("run_type"),
                "target_id": log.get("target_id"),
                "passed": snapshot.get("passed") if isinstance(snapshot, dict) else log.get("run_status") == "passed",
                "duration_ms": log.get("duration_ms"),
                "response_snapshot": snapshot,
            }
        if operation in {"batch_progress", "run_batch_progress", "batchstatus"}:
            if target_id is None:
                raise CustomException(msg="查询进度需要 target_id（execution_id）")
            from ..run_batch.service import ApiAutoRunBatchService

            row = await ApiAutoRunBatchService.get_execution_detail_service(auth, int(target_id))
            if row.get("project_id") != project_id:
                raise CustomException(msg="执行记录不属于当前项目")
            return await ApiAutoRunBatchService.get_execution_progress_service(auth, int(target_id))
        if operation in {"plan_progress", "run_plan_progress"}:
            if target_id is None:
                raise CustomException(msg="查询进度需要 target_id（execution_id）")
            from ..run_plan.service import ApiAutoRunPlanService

            progress = await ApiAutoRunPlanService.get_execution_progress_service(auth, int(target_id))
            row = await ApiAutoRunPlanService.get_execution_detail_service(auth, int(target_id))
            if row.get("project_id") != project_id:
                raise CustomException(msg="执行记录不属于当前项目")
            return progress
        if operation in {"cancel_batch", "cancelbatch"}:
            if target_id is None:
                raise CustomException(msg="取消执行需要 target_id（execution_id）")
            from ..run_batch.service import ApiAutoRunBatchService

            result = await ApiAutoRunBatchService.cancel_execution_service(auth, int(target_id))
            if result.get("project_id") != project_id:
                raise CustomException(msg="执行记录不属于当前项目")
            return result
        if operation in {"coordinator_status", "coordinatorstatus", "queue_status"}:
            from ..run_coordinator.service import ApiAutoRunCoordinatorService

            return await ApiAutoRunCoordinatorService.get_status_service(auth, project_id)
        if target_id is None:
            raise CustomException(msg="缺少 target_id 参数")
        if operation in {"runrequest", "run_interface", "run-interface"}:
            return await ApiAutoRuntimeService.run_request(
                auth,
                int(target_id),
                environment_id=environment_id,
                extra_vars=extra_vars,
            )
        if operation in {"runcollection", "run_collection", "run-collection"}:
            return await ApiAutoRuntimeService.run_collection(
                auth,
                int(target_id),
                environment_id=environment_id,
                extra_vars=extra_vars,
            )
        if operation in {"runtestcase", "run_test_case", "run-test-case"}:
            return await ApiAutoRuntimeService.run_test_case(
                auth,
                int(target_id),
                environment_id=environment_id,
                extra_vars=extra_vars,
            )
        if operation in {"run_batch", "runbatch"}:
            from ..run_batch.schema import ApiAutoRunBatchRunSchema
            from ..run_batch.service import ApiAutoRunBatchService

            result = await ApiAutoRunBatchService.run_service(
                auth,
                int(target_id),
                ApiAutoRunBatchRunSchema(
                    environment_id=environment_id,
                    runtime_overrides=extra_vars,
                    async_mode=True,
                    from_invoke=True,
                ),
            )
            return result
        if operation in {"run_plan", "runplan"}:
            from ..run_plan.schema import ApiAutoRunPlanRunSchema
            from ..run_plan.service import ApiAutoRunPlanService

            return await ApiAutoRunPlanService.run_service(
                auth,
                int(target_id),
                ApiAutoRunPlanRunSchema(runtime_overrides=extra_vars, async_mode=True),
            )
        raise CustomException(msg=f"不支持的 opt: {opt}")

    @classmethod
    async def rotate_token_service(cls, auth: AuthSchema, project_id: int) -> dict[str, str]:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        from ..project.service import ApiAutoProjectService

        row = await ApiAutoProjectService._get_or_create_global_config(auth, project_id)
        settings = dict(row.settings or {})
        token = secrets.token_urlsafe(32)
        settings["invoke_token"] = token
        settings["invoke_enabled"] = True
        row.settings = settings
        await auth.db.flush()
        return {"invoke_token": token, "invoke_enabled": "true"}
