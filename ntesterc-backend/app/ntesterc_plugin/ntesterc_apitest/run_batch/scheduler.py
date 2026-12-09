# @author: ntesterc
"""批量作业定时调度（APScheduler）。"""

from __future__ import annotations

from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_tasks.ntesterc_jobs.apscheduler_bridge import scheduler
from apscheduler.jobstores.base import JobLookupError
from apscheduler.triggers.cron import CronTrigger

JOB_PREFIX = "api_auto_run_batch_"


async def _scheduled_batch_job(batch_id: int) -> None:
    from app.ntesterc_core.ntesterc_database import async_db_session

    async with async_db_session() as db:
        from app.api.v1.ntesterc_auth.schema import AuthSchema

        from .schema import ApiAutoRunBatchRunSchema
        from .service import ApiAutoRunBatchService

        auth = AuthSchema(db=db, user=None, check_data_scope=False)
        try:
            await ApiAutoRunBatchService.run_service(
                auth,
                batch_id,
                ApiAutoRunBatchRunSchema(async_mode=True),
            )
            await db.commit()
        except Exception:
            log.exception("定时批量作业执行失败 batch_id=%s", batch_id)
            await db.rollback()


def _job_id(batch_id: int) -> str:
    return f"{JOB_PREFIX}{batch_id}"


def sync_batch_schedule(batch_id: int, schedule_config: dict | None) -> None:
    """根据 schedule_config 注册或移除 Cron 任务。"""
    job_id = _job_id(batch_id)
    try:
        scheduler.remove_job(job_id)
    except JobLookupError:
        pass

    if not isinstance(schedule_config, dict) or not schedule_config.get("enabled"):
        return

    cron_expr = str(schedule_config.get("cron") or "").strip()
    if not cron_expr:
        return

    fields = cron_expr.split()
    if len(fields) not in (5, 6, 7):
        raise ValueError("Cron 表达式格式不正确")

    # 支持标准 5 段 Linux cron 或 6/7 段（含秒）
    if len(fields) == 5:
        minute, hour, day, month, day_of_week = fields
        trigger = CronTrigger(
            minute=minute,
            hour=hour,
            day=day,
            month=month,
            day_of_week=day_of_week,
            timezone=str(schedule_config.get("timezone") or "Asia/Shanghai"),
        )
    else:
        parsed = [f if f != "?" else "*" for f in fields]
        if len(parsed) == 6:
            parsed.append("*")
        second, minute, hour, day, month, day_of_week, year = parsed[:7]
        trigger = CronTrigger(
            second=second,
            minute=minute,
            hour=hour,
            day=day,
            month=month,
            day_of_week=day_of_week,
            year=year,
            timezone=str(schedule_config.get("timezone") or "Asia/Shanghai"),
        )

    scheduler.add_job(
        _scheduled_batch_job,
        trigger=trigger,
        id=job_id,
        replace_existing=True,
        kwargs={"batch_id": batch_id},
        misfire_grace_time=120,
    )
    log.info("已注册批量作业定时任务 batch_id=%s cron=%s", batch_id, cron_expr)


async def reload_all_batch_schedules() -> None:
    """应用启动时加载所有启用的定时作业。"""
    from app.ntesterc_core.ntesterc_database import async_db_session

    async with async_db_session() as db:
        from sqlalchemy import select

        from app.api.v1.ntesterc_auth.schema import AuthSchema

        from .model import ApiAutoRunBatchModel

        auth = AuthSchema(db=db, user=None, check_data_scope=False)
        sql = select(ApiAutoRunBatchModel).where(ApiAutoRunBatchModel.is_deleted == False)  # noqa: E712
        result = await auth.db.execute(sql)
        for row in result.scalars().all():
            if isinstance(row.schedule_config, dict) and row.schedule_config.get("enabled"):
                try:
                    sync_batch_schedule(row.id, row.schedule_config)
                except Exception:
                    log.exception("加载定时作业失败 batch_id=%s", row.id)
