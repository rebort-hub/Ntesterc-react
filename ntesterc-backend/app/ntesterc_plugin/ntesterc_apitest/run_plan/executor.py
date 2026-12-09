# @author: ntesterc
"""多环境计划异步执行器。"""

from __future__ import annotations

import asyncio
from datetime import datetime
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_database import async_db_session
from app.ntesterc_core.ntesterc_logging import log

from ..run_batch.crud import ApiAutoRunBatchCRUD
from ..run_batch.executor import execute_batch_execution
from ..run_batch.schema import ApiAutoRunBatchRunSchema
from ..run_batch.service import ApiAutoRunBatchService
from .crud import ApiAutoRunPlanCRUD, ApiAutoRunPlanExecutionCRUD


async def execute_plan_execution(execution_id: int, user_id: int | None = None) -> None:
    async with async_db_session() as db:
        auth = AuthSchema(db=db, user=None, check_data_scope=False)
        if user_id is not None:
            from app.api.v1.ntesterc_system.user.model import UserModel

            auth.user = await db.get(UserModel, user_id)

        exec_crud = ApiAutoRunPlanExecutionCRUD(auth)
        execution = await exec_crud.get_obj_by_id_crud(execution_id)
        if not execution:
            return

        plan = await ApiAutoRunPlanCRUD(auth).get_obj_by_id_crud(execution.plan_id)
        if not plan:
            await exec_crud.update_row(
                execution,
                run_status="failed",
                error_message="计划不存在",
                finished_at=datetime.now(),
            )
            await db.commit()
            return

        batch = await ApiAutoRunBatchCRUD(auth).get_obj_by_id_crud(plan.batch_id)
        if not batch:
            await exec_crud.update_row(
                execution,
                run_status="failed",
                error_message="关联作业不存在",
                finished_at=datetime.now(),
            )
            await db.commit()
            return

        env_ids = [int(x) for x in (plan.environment_ids or []) if x is not None]
        if not env_ids:
            await exec_crud.update_row(
                execution,
                run_status="failed",
                error_message="计划未配置环境",
                finished_at=datetime.now(),
            )
            await db.commit()
            return

        await exec_crud.update_row(execution, run_status="running", started_at=datetime.now(), progress=0)
        await db.commit()

        merged_overrides: dict[str, Any] = {}
        if isinstance(plan.runtime_overrides, dict):
            merged_overrides.update(plan.runtime_overrides)

        env_results: list[dict[str, Any]] = []
        failed = False
        total = len(env_ids)

        async def _run_one_env(env_id: int, index: int) -> dict[str, Any]:
            batch_exec = await ApiAutoRunBatchService._create_execution(
                auth,
                batch=batch,
                data=ApiAutoRunBatchRunSchema(
                    environment_id=env_id,
                    runtime_overrides=merged_overrides,
                    async_mode=False,
                ),
            )
            batch_execution_id = batch_exec["execution_id"]
            await execute_batch_execution(batch_execution_id, user_id=user_id)
            refreshed = await ApiAutoRunBatchService.get_execution_detail_service(auth, batch_execution_id)
            return {
                "environment_id": env_id,
                "batch_execution_id": batch_execution_id,
                "passed": refreshed.get("run_status") == "passed",
                "run_status": refreshed.get("run_status"),
                "summary": refreshed.get("result_summary"),
                "order": index,
            }

        if plan.execute_strategy == "parallel_environments":
            results = await asyncio.gather(*[_run_one_env(env_id, i) for i, env_id in enumerate(env_ids)])
            env_results = list(results)
        else:
            for index, env_id in enumerate(env_ids):
                env_results.append(await _run_one_env(env_id, index))
                await exec_crud.update_row(
                    execution,
                    progress=int(((index + 1) / max(total, 1)) * 100),
                    environment_results=env_results,
                )
                await db.commit()

        for row in env_results:
            if not row.get("passed"):
                failed = True

        await exec_crud.update_row(
            execution,
            run_status="failed" if failed else "passed",
            progress=100,
            environment_results=env_results,
            finished_at=datetime.now(),
            error_message=None if not failed else "部分环境执行未通过",
        )
        await db.commit()


def schedule_plan_execution(execution_id: int, user_id: int | None = None) -> None:
    async def _wrapper() -> None:
        try:
            await execute_plan_execution(execution_id, user_id=user_id)
        except Exception:
            log.exception("多环境计划执行失败 execution_id=%s", execution_id)

    asyncio.create_task(_wrapper())
