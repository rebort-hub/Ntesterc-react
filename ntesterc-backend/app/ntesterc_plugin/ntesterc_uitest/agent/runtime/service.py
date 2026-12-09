# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import json
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ...case.model import UiCaseModel
from ...case.schema import UiCaseOutSchema
from ...job.model import UiJobModel
from ...job.schema import UiJobOutSchema
from ...report.job_report import ensure_job_report
from ..model import UiAgentModel
from .schema import UiAgentHeartbeatSchema, UiAgentReportSchema


class UiAgentRuntimeService:
    """本地 UI Test Agent 运行时（Token 认证，无需用户登录）"""

    HEARTBEAT_TTL_SEC = 120

    @classmethod
    async def _resolve_agent(cls, db: AsyncSession, agent_token: str | None) -> UiAgentModel:
        token = (agent_token or "").strip()
        if not token:
            raise CustomException(msg="缺少 X-Agent-Token", status_code=401)
        sql = select(UiAgentModel).where(
            UiAgentModel.agent_token == token,
            UiAgentModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        agent = result.scalar_one_or_none()
        if not agent:
            raise CustomException(msg="Agent Token 无效", status_code=401)
        return agent

    @classmethod
    def _is_online(cls, agent: UiAgentModel) -> bool:
        if agent.agent_status == "offline":
            return False
        if not agent.updated_time:
            return agent.agent_status in {"online", "busy"}
        return agent.updated_time >= datetime.now() - timedelta(seconds=cls.HEARTBEAT_TTL_SEC)

    @classmethod
    async def heartbeat_service(
        cls,
        db: AsyncSession,
        agent_token: str | None,
        data: UiAgentHeartbeatSchema,
    ) -> dict[str, Any]:
        agent = await cls._resolve_agent(db, agent_token)
        agent.agent_status = "online"
        if data.agent_version:
            agent.agent_version = data.agent_version.strip()
        if data.host_name:
            agent.host_name = data.host_name.strip()
        if data.os_name:
            agent.os_name = data.os_name.strip()
        if data.ip_address:
            agent.ip_address = data.ip_address.strip()
        if data.cdp_url:
            agent.cdp_url = data.cdp_url.strip()
        if data.current_url:
            agent.current_url = data.current_url.strip()
        if data.viewport_width is not None:
            agent.viewport_width = data.viewport_width
        if data.viewport_height is not None:
            agent.viewport_height = data.viewport_height
        if data.metrics:
            agent.metrics_json = json.dumps(data.metrics, ensure_ascii=False)
        if not agent.instance_code:
            agent.instance_code = f"BR-{agent.id}"
        await db.flush()
        return {
            "ok": True,
            "agent_id": agent.id,
            "agent_key": agent.agent_key,
            "name": agent.name,
        }

    @classmethod
    async def save_screenshot_service(
        cls,
        db: AsyncSession,
        agent_token: str | None,
        content: bytes,
        ext: str = "jpeg",
    ) -> dict[str, Any]:
        if not content:
            raise CustomException(msg="截图内容为空")
        agent = await cls._resolve_agent(db, agent_token)
        safe_ext = (ext or "jpeg").lstrip(".").lower()
        if safe_ext not in {"jpg", "jpeg", "png", "webp"}:
            safe_ext = "jpeg"
        if safe_ext == "jpg":
            safe_ext = "jpeg"

        base_dir = settings.STATIC_ROOT / "upload" / "uitest" / "agent_preview" / str(agent.id)
        base_dir.mkdir(parents=True, exist_ok=True)
        filename = f"preview_{datetime.now().strftime('%Y%m%d%H%M%S%f')}.{safe_ext}"
        filepath = base_dir / filename
        filepath.write_bytes(content)

        url = f"{settings.STATIC_URL}/upload/uitest/agent_preview/{agent.id}/{filename}"
        agent.preview_image_url = url
        await db.flush()
        return {"preview_image_url": url}

    @classmethod
    async def poll_job_service(cls, db: AsyncSession, agent_token: str | None) -> dict[str, Any]:
        agent = await cls._resolve_agent(db, agent_token)
        if agent.agent_status == "busy":
            return {"job": None, "case": None}

        agent.agent_status = "online"
        await db.flush()

        sql = (
            select(UiJobModel)
            .where(
                UiJobModel.job_status == "pending",
                UiJobModel.is_deleted == False,  # noqa: E712
                or_(UiJobModel.agent_id.is_(None), UiJobModel.agent_id == agent.id),
            )
            .order_by(UiJobModel.id.asc())
            .limit(1)
        )
        result = await db.execute(sql)
        job = result.scalar_one_or_none()
        if not job:
            return {"job": None, "case": None}

        job.job_status = "running"
        job.agent_id = agent.id
        agent.agent_status = "busy"
        await db.flush()

        case_out: dict[str, Any] | None = None
        if job.case_id:
            case_sql = select(UiCaseModel).where(
                UiCaseModel.id == job.case_id,
                UiCaseModel.is_deleted == False,  # noqa: E712
            )
            case_result = await db.execute(case_sql)
            case = case_result.scalar_one_or_none()
            if case:
                case_out = UiCaseOutSchema.model_validate(case).model_dump()

        return {
            "job": UiJobOutSchema.model_validate(job).model_dump(),
            "case": case_out,
        }

    @classmethod
    async def report_job_service(
        cls,
        db: AsyncSession,
        agent_token: str | None,
        data: UiAgentReportSchema,
    ) -> dict[str, Any]:
        agent = await cls._resolve_agent(db, agent_token)
        sql = select(UiJobModel).where(
            UiJobModel.id == data.job_id,
            UiJobModel.agent_id == agent.id,
            UiJobModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        job = result.scalar_one_or_none()
        if not job:
            raise CustomException(msg="任务不存在或不属于当前 Agent")

        status = (data.job_status or "").strip().lower()
        if status not in {"passed", "failed"}:
            raise CustomException(msg="job_status 须为 passed 或 failed")

        summary_payload: dict[str, Any] = {
            "logs": data.logs[-200:],
            "agent_id": agent.id,
            "agent_key": agent.agent_key,
            "finished_at": datetime.now().isoformat(),
        }
        if data.result_summary:
            try:
                parsed = json.loads(data.result_summary)
                if isinstance(parsed, dict):
                    summary_payload.update(parsed)
            except json.JSONDecodeError:
                summary_payload["message"] = data.result_summary

        job.job_status = status
        job.result_summary = json.dumps(summary_payload, ensure_ascii=False)
        agent.agent_status = "online"

        report_id = await ensure_job_report(db, job=job, status=status, summary=summary_payload)
        await db.flush()

        return {
            "ok": True,
            "job_id": job.id,
            "report_id": report_id,
            "job_status": status,
        }
