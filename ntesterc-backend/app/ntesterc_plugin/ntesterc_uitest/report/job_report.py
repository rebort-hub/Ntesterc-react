# -*- coding: utf-8 -*-
"""任务执行完成时写入测试报告，供报告统计页聚合。"""
from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.ntesterc_utils.common_util import uuid4_str

from ..job.model import UiJobModel
from .model import UiReportModel

REPORTABLE_STATUSES = frozenset({"passed", "failed"})


def build_report_title(job_name: str) -> str:
    return f"{job_name} - 执行报告"


def build_report_description(summary: dict[str, Any]) -> str:
    return json.dumps(summary, ensure_ascii=False)[:4000]


async def ensure_job_report(
    db: AsyncSession,
    *,
    job: UiJobModel,
    status: str,
    summary: dict[str, Any] | None = None,
) -> int | None:
    """若该任务尚无报告且状态为 passed/failed，则创建一条报告记录。"""
    normalized = (status or "").strip().lower()
    if normalized not in REPORTABLE_STATUSES:
        return None

    existing = await db.execute(
        select(UiReportModel.id)
        .where(
            UiReportModel.job_id == job.id,
            UiReportModel.is_deleted == False,  # noqa: E712
        )
        .limit(1)
    )
    if existing.scalar_one_or_none():
        return None

    summary_payload = dict(summary or {})
    report = UiReportModel(
        project_id=job.project_id,
        title=build_report_title(job.name or f"任务#{job.id}"),
        report_type="job",
        report_status=normalized,
        job_id=job.id,
        description=build_report_description(summary_payload),
    )
    db.add(report)
    await db.flush()
    return report.id


async def backfill_missing_job_reports(db: AsyncSession, *, project_id: int) -> int:
    """将尚无报告记录的已完成任务补写入报告表（幂等）。"""
    jobs_result = await db.execute(
        select(UiJobModel).where(
            UiJobModel.project_id == project_id,
            UiJobModel.is_deleted == False,  # noqa: E712
            UiJobModel.job_status.in_(list(REPORTABLE_STATUSES)),
        )
    )
    jobs = list(jobs_result.scalars().all())
    created = 0
    for job in jobs:
        summary = {}
        if job.result_summary:
            try:
                parsed = json.loads(job.result_summary)
                if isinstance(parsed, dict):
                    summary = parsed
            except json.JSONDecodeError:
                summary = {"message": job.result_summary}
        report_id = await ensure_job_report(db, job=job, status=job.job_status, summary=summary)
        if report_id:
            created += 1
    if created:
        await db.flush()
    return created


def ensure_job_report_sync(
    session,
    *,
    job_id: int,
    project_id: int,
    job_name: str,
    status: str,
    summary: dict[str, Any] | None = None,
) -> None:
    """子进程 / 同步连接：raw SQL 写入报告，避免加载 ORM 关系。"""
    normalized = (status or "").strip().lower()
    if normalized not in REPORTABLE_STATUSES:
        return

    exists = session.execute(
        text(
            "SELECT id FROM uitest_report "
            "WHERE job_id = :job_id AND is_deleted = 0 LIMIT 1"
        ),
        {"job_id": job_id},
    ).first()
    if exists:
        return

    now = datetime.now()
    session.execute(
        text(
            "INSERT INTO uitest_report "
            "(uuid, status, project_id, title, report_type, report_status, job_id, description, "
            "created_time, updated_time, is_deleted) "
            "VALUES "
            "(:uuid, '0', :project_id, :title, 'job', :report_status, :job_id, :description, "
            ":created_time, :updated_time, 0)"
        ),
        {
            "uuid": uuid4_str(),
            "project_id": project_id,
            "title": build_report_title(job_name or f"任务#{job_id}"),
            "report_status": normalized,
            "job_id": job_id,
            "description": build_report_description(dict(summary or {})),
            "created_time": now,
            "updated_time": now,
        },
    )
