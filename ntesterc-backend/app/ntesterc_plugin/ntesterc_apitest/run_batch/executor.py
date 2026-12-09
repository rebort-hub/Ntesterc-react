# @author: ntesterc
"""批量作业异步执行器。"""

from __future__ import annotations

import asyncio
from datetime import datetime
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_database import async_db_session
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log

from ..run_log.runtime_service import ApiAutoRuntimeService
from .crud import ApiAutoRunBatchCRUD, ApiAutoRunBatchExecutionCRUD
from .notify import dispatch_batch_completion_notify


def _merge_vars(*parts: dict[str, Any] | None) -> dict[str, Any]:
    out: dict[str, Any] = {}
    for part in parts:
        if isinstance(part, dict):
            out.update(part)
    return out


def _normalize_items(raw: list | None) -> list[dict[str, Any]]:
    if not isinstance(raw, list):
        return []
    items = [x for x in raw if isinstance(x, dict) and x.get("enabled", True) is not False]
    items.sort(key=lambda x: int(x.get("order") or 0))
    return items


async def _run_item(
    auth: AuthSchema,
    item: dict[str, Any],
    *,
    environment_id: int | None,
    extra_vars: dict[str, Any] | None,
    retry_policy: dict[str, Any] | None,
) -> dict[str, Any]:
    item_type = str(item.get("type") or "").lower()
    target_id = int(item.get("target_id"))
    retries = int((retry_policy or {}).get("count") or 0)
    interval_ms = int((retry_policy or {}).get("interval_ms") or 500)
    last: dict[str, Any] = {"passed": False, "error": "未知作业项类型"}

    async def _once() -> dict[str, Any]:
        if item_type == "request":
            return await ApiAutoRuntimeService.run_request(
                auth,
                target_id,
                environment_id=environment_id,
                extra_vars=extra_vars,
            )
        if item_type in {"test_case", "testcase"}:
            return await ApiAutoRuntimeService.run_test_case(
                auth,
                target_id,
                environment_id=environment_id,
                extra_vars=extra_vars,
            )
        if item_type == "collection":
            return await ApiAutoRuntimeService.run_collection(
                auth,
                target_id,
                environment_id=environment_id,
                extra_vars=extra_vars,
            )
        raise CustomException(msg=f"不支持的作业项类型: {item_type}")

    attempt = 0
    while attempt <= retries:
        last = await _once()
        if last.get("passed"):
            return last
        attempt += 1
        if attempt <= retries:
            await asyncio.sleep(max(0, interval_ms) / 1000)
    return last


async def execute_batch_execution(execution_id: int, user_id: int | None = None) -> None:
    """在独立会话中执行批量作业。"""
    async with async_db_session() as db:
        auth = AuthSchema(db=db, user=None, check_data_scope=False)
        if user_id is not None:
            from app.api.v1.ntesterc_system.user.model import UserModel

            user = await db.get(UserModel, user_id)
            auth.user = user

        exec_crud = ApiAutoRunBatchExecutionCRUD(auth)
        execution = await exec_crud.get_obj_by_id_crud(execution_id)
        if not execution:
            log.warning("批量作业执行记录不存在: %s", execution_id)
            return

        batch = await ApiAutoRunBatchCRUD(auth).get_obj_by_id_crud(execution.batch_id)
        if not batch:
            await exec_crud.update_row(
                execution,
                run_status="failed",
                error_message="作业定义不存在",
                finished_at=datetime.now(),
            )
            await db.commit()
            return

        items = _normalize_items(batch.items)
        total = len(items)
        await exec_crud.update_row(
            execution,
            run_status="running",
            total_items=total,
            started_at=datetime.now(),
            progress=0,
        )
        await db.commit()

        extra_vars = _merge_vars(batch.runtime_overrides, execution.runtime_overrides)
        environment_id = execution.environment_id or batch.environment_id
        item_results: list[dict[str, Any]] = []
        passed_count = 0
        failed_count = 0
        failed = False

        for index, item in enumerate(items):
            await db.refresh(execution)
            if execution.cancel_requested:
                cancel_summary = {
                    "batch_id": batch.id,
                    "batch_name": batch.name,
                    "passed": False,
                    "total_items": total,
                    "executed_items": len(item_results),
                    "passed_items": passed_count,
                    "failed_items": failed_count,
                    "items": item_results,
                    "cancelled": True,
                }
                await exec_crud.update_row(
                    execution,
                    run_status="cancelled",
                    progress=int((index / max(total, 1)) * 100),
                    passed_items=passed_count,
                    failed_items=failed_count,
                    result_summary=cancel_summary,
                    finished_at=datetime.now(),
                )
                await db.commit()
                await dispatch_batch_completion_notify(
                    auth,
                    batch=batch,
                    execution=execution,
                    run_status="cancelled",
                    summary=cancel_summary,
                )
                return

            try:
                one = await _run_item(
                    auth,
                    item,
                    environment_id=environment_id,
                    extra_vars=extra_vars,
                    retry_policy=batch.retry_policy if isinstance(batch.retry_policy, dict) else None,
                )
            except Exception as exc:
                one = {"passed": False, "error": str(exc), "assert_errors": [str(exc)]}

            item_results.append(
                {
                    "index": index,
                    "type": item.get("type"),
                    "target_id": item.get("target_id"),
                    "name": item.get("name"),
                    "passed": bool(one.get("passed")),
                    "duration_ms": one.get("duration_ms"),
                    "run_log_id": one.get("run_log_id"),
                    "error": one.get("error"),
                }
            )
            if one.get("passed"):
                passed_count += 1
            else:
                failed_count += 1
                failed = True
                if batch.fail_fast:
                    break

            progress = int(((index + 1) / max(total, 1)) * 100)
            await exec_crud.update_row(
                execution,
                progress=progress,
                passed_items=passed_count,
                failed_items=failed_count,
            )
            await db.commit()

        summary = {
            "batch_id": batch.id,
            "batch_name": batch.name,
            "passed": not failed,
            "total_items": total,
            "executed_items": len(item_results),
            "passed_items": passed_count,
            "failed_items": failed_count,
            "items": item_results,
        }
        await exec_crud.update_row(
            execution,
            run_status="failed" if failed else "passed",
            progress=100,
            passed_items=passed_count,
            failed_items=failed_count,
            result_summary=summary,
            finished_at=datetime.now(),
            error_message=None if not failed else "部分作业项未通过",
        )
        await db.commit()

        report_id: int | None = None
        try:
            from ..report.service import ApiAutoRunReportService

            report = await ApiAutoRunReportService.create_from_batch_execution(auth, execution_id=execution.id)
            report_id = report.get("id")
            await exec_crud.update_row(execution, report_id=report_id)
            await db.commit()
        except Exception:
            log.exception("生成批量作业报告失败 execution_id=%s", execution_id)

        await dispatch_batch_completion_notify(
            auth,
            batch=batch,
            execution=execution,
            run_status="failed" if failed else "passed",
            summary=summary,
            report_id=report_id,
        )


def schedule_batch_execution(execution_id: int, user_id: int | None = None) -> None:
    """投递后台执行任务。"""

    async def _wrapper() -> None:
        try:
            await execute_batch_execution(execution_id, user_id=user_id)
        except Exception:
            log.exception("批量作业执行失败 execution_id=%s", execution_id)

    asyncio.create_task(_wrapper())
