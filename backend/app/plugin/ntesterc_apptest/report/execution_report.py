# -*- coding: utf-8 -*-
"""执行完成时写入测试报告"""
from __future__ import annotations

import json
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_system.auth.schema import AuthSchema

from ..execution.model import AppExecutionModel
from .crud import AppReportCRUD
from .model import AppReportModel
from .schema import AppReportCreateSchema

REPORTABLE_STATUSES = frozenset({"passed", "failed"})


def build_report_title(execution_name: str) -> str:
    return f"{execution_name} - 执行报告"


def build_summary_payload(execution: AppExecutionModel) -> dict[str, Any]:
    summary: dict[str, Any] = {
        "execution_id": execution.id,
        "name": execution.name,
        "platform": execution.platform,
        "run_status": execution.run_status,
        "progress": execution.progress,
        "case_id": execution.case_id,
        "device_id": execution.device_id,
        "started_at": execution.started_at.isoformat() if execution.started_at else None,
        "finished_at": execution.finished_at.isoformat() if execution.finished_at else None,
    }
    if execution.result_summary:
        try:
            summary["result"] = json.loads(execution.result_summary)
        except json.JSONDecodeError:
            summary["result_raw"] = execution.result_summary
    return summary


async def ensure_execution_report(
    auth: AuthSchema,
    *,
    execution: AppExecutionModel,
    title: str | None = None,
) -> int | None:

    normalized = (execution.run_status or "").strip().lower()
    if normalized not in REPORTABLE_STATUSES:
        return None

    existing = await auth.db.execute(
        select(AppReportModel.id).where(
            AppReportModel.execution_id == execution.id,
            AppReportModel.is_deleted == False,  
        ).limit(1)
    )
    report_id = existing.scalar_one_or_none()
    if report_id:
        return int(report_id)

    report_title = (title or build_report_title(execution.name or f"执行#{execution.id}")).strip()
    summary = build_summary_payload(execution)
    summary_json = json.dumps(summary, ensure_ascii=False, indent=2)
    report_status = "passed" if normalized == "passed" else "failed"

    obj = await AppReportCRUD(auth).create_obj_crud(
        data=AppReportCreateSchema(
            project_id=execution.project_id,
            title=report_title,
            report_type="execution",
            report_status=report_status,
            execution_id=execution.id,
            case_id=execution.case_id,
            summary_json=summary_json,
            html_content=None,
        )
    )
    return obj.id if obj else None


async def backfill_missing_execution_reports(db: AsyncSession, *, project_id: int) -> int:
  
    executions_result = await db.execute(
        select(AppExecutionModel).where(
            AppExecutionModel.project_id == project_id,
            AppExecutionModel.is_deleted == False,  
            AppExecutionModel.is_recycled == False, 
            AppExecutionModel.run_status.in_(list(REPORTABLE_STATUSES)),
        )
    )
    executions = list(executions_result.scalars().all())
    if not executions:
        return 0

    existing_result = await db.execute(
        select(AppReportModel.execution_id).where(
            AppReportModel.project_id == project_id,
            AppReportModel.is_deleted == False,  
            AppReportModel.execution_id.isnot(None),
        )
    )
    covered = {int(x) for x in existing_result.scalars().all() if x is not None}

    created = 0
    for execution in executions:
        if execution.id in covered:
            continue
        normalized = (execution.run_status or "").strip().lower()
        if normalized not in REPORTABLE_STATUSES:
            continue
        report_title = build_report_title(execution.name or f"执行#{execution.id}")
        summary = build_summary_payload(execution)
        summary_json = json.dumps(summary, ensure_ascii=False, indent=2)
        report_status = "passed" if normalized == "passed" else "failed"
        report = AppReportModel(
            project_id=execution.project_id,
            title=report_title,
            report_type="execution",
            report_status=report_status,
            execution_id=execution.id,
            case_id=execution.case_id,
            summary_json=summary_json,
            html_content=None,
        )
        db.add(report)
        created += 1
    if created:
        await db.flush()
    return created
