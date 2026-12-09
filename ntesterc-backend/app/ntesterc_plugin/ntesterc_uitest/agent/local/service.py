# -*- coding: utf-8 -*-
"""本地 Python Agent。"""

from __future__ import annotations

import json
import secrets
import uuid
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ...case.model import UiCaseModel
from ...job.model import UiJobModel
from ...report.job_report import ensure_job_report
from ..model import UiAgentModel
from .auth import LocalAgentContext
from .schema import (
    AgentHeartbeatBody,
    AgentJobCompleteBody,
    AgentJobReportLogBody,
    AgentJobReportStepBody,
    AgentRegisterBody,
)

PAIR_KEY_PREFIX = "uitest:agent:pair:"
HEARTBEAT_TIMEOUT_SECONDS = 90


class UiLocalAgentService:
    @staticmethod
    def _pair_redis_key(token: str) -> str:
        return f"{PAIR_KEY_PREFIX}{token}"

    @staticmethod
    def _fmt_dt(dt: datetime) -> str:
        return dt.strftime("%Y-%m-%d %H:%M:%S")

    @staticmethod
    def _parse_json(text: str | None) -> dict[str, Any]:
        if not text:
            return {}
        try:
            parsed = json.loads(text)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}

    @classmethod
    async def create_pairing_token_service(
        cls,
        redis: Redis,
        *,
        project_id: int | None,
        ttl_seconds: int,
        creator_id: int | None,
    ) -> dict[str, Any]:
        token = secrets.token_urlsafe(24)
        expires_at = datetime.now() + timedelta(seconds=ttl_seconds)
        payload = {
            "projectId": project_id,
            "creatorId": creator_id,
            "expiresAt": expires_at.isoformat(),
        }
        await redis.set(cls._pair_redis_key(token), json.dumps(payload), ex=ttl_seconds)
        return {
            "pairToken": token,
            "ttlSeconds": ttl_seconds,
            "expiresAt": cls._fmt_dt(expires_at),
        }

    @classmethod
    async def _load_pairing_payload(cls, redis: Redis, pair_token: str) -> dict[str, Any]:
        raw = await redis.get(cls._pair_redis_key(pair_token.strip()))
        if not raw:
            raise CustomException(
                msg="配对码无效或已过期（配对码仅可使用一次，重复启动请去掉 --pair-token 使用已保存 Token）",
                status_code=400,
            )
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        return json.loads(raw)

    @classmethod
    async def register_agent_service(
        cls,
        db: AsyncSession,
        redis: Redis,
        body: AgentRegisterBody,
    ) -> dict[str, Any]:
        payload = await cls._load_pairing_payload(redis, body.pair_token)
        project_id = payload.get("projectId")
        agent_token = secrets.token_urlsafe(32)
        instance_code = f"BR-{uuid.uuid4().hex[:8].upper()}"
        now = datetime.now()

        width, height = 1920, 1080
        if body.resolution and "x" in body.resolution.lower():
            parts = body.resolution.lower().split("x", 1)
            try:
                width, height = int(parts[0]), int(parts[1])
            except ValueError:
                pass

        agent = UiAgentModel(
            name=body.name.strip(),
            agent_key=f"agent-{uuid.uuid4().hex[:12]}",
            host_name=body.host_name or "",
            agent_version=body.agent_version,
            browser_type=body.browser_type or "chrome",
            agent_status="online",
            agent_token=agent_token,
            concurrency=1,
            instance_code=instance_code,
            cdp_url=body.cdp_url or None,
            os_name=body.os_name or None,
            viewport_width=width,
            viewport_height=height,
            labels_json=json.dumps(
                {
                    "capabilities": body.capabilities,
                    "source": "local_python_agent",
                    "registeredAt": cls._fmt_dt(now),
                },
                ensure_ascii=False,
            ),
            description=f"project_id={project_id}" if project_id else None,
        )
        db.add(agent)
        await db.flush()
        await redis.delete(cls._pair_redis_key(body.pair_token.strip()))

        return {
            "id": agent.id,
            "instId": instance_code,
            "name": agent.name,
            "agentToken": agent_token,
            "browserType": agent.browser_type,
            "status": "running",
            "serverTime": cls._fmt_dt(now),
        }

    @classmethod
    async def heartbeat_service(
        cls,
        db: AsyncSession,
        ctx: LocalAgentContext,
        body: AgentHeartbeatBody,
        redis: Redis | None = None,
    ) -> dict[str, Any]:
        agent = ctx.agent
        agent.agent_status = "busy" if body.status == "busy" else "online"
        if body.cdp_url:
            agent.cdp_url = body.cdp_url.strip()
        if body.current_url:
            agent.current_url = body.current_url.strip()
        if body.browser_version:
            agent.agent_version = body.browser_version.strip()
        if body.resolution and "x" in body.resolution.lower():
            parts = body.resolution.lower().split("x", 1)
            try:
                agent.viewport_width = int(parts[0])
                agent.viewport_height = int(parts[1])
            except ValueError:
                pass
        if body.metrics:
            agent.metrics_json = json.dumps(body.metrics, ensure_ascii=False)
        await db.flush()
        embed_recorder: dict[str, Any] | None = None
        embed_pointers: list[dict[str, Any]] = []
        if redis is not None:
            try:
                from ...recorder.embed_delegate import drain_agent_pointer_queue, pop_agent_embed_task

                embed_recorder = await pop_agent_embed_task(redis, int(agent.id))
                embed_pointers = await drain_agent_pointer_queue(redis, int(agent.id))
            except Exception:
                embed_recorder = None
                embed_pointers = []
        payload: dict[str, Any] = {
            "instanceId": str(agent.id),
            "status": agent.agent_status,
            "lastHeartbeatAt": cls._fmt_dt(datetime.now()),
        }
        if embed_recorder:
            payload["embedRecorder"] = embed_recorder
        if embed_pointers:
            payload["embedPointers"] = embed_pointers
        return payload

    @classmethod
    async def save_screenshot_service(
        cls,
        db: AsyncSession,
        ctx: LocalAgentContext,
        content: bytes,
        ext: str = "jpeg",
    ) -> dict[str, Any]:
        if not content:
            raise CustomException(msg="截图内容为空")
        agent = ctx.agent
        safe_ext = (ext or "jpeg").lstrip(".").lower()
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
        return {"previewImageUrl": url}

    @classmethod
    def _extract_script_from_case(cls, case: UiCaseModel | None) -> list[dict[str, Any]]:
        if not case:
            return []
        if case.flow_data:
            flow = cls._parse_json(case.flow_data)
            script = flow.get("script")
            if isinstance(script, list):
                return script
        return []

    @classmethod
    async def poll_jobs_service(cls, db: AsyncSession, ctx: LocalAgentContext) -> list[dict[str, Any]]:
        agent = ctx.agent
        sql = (
            select(UiJobModel)
            .where(
                UiJobModel.job_status == "running",
                UiJobModel.is_deleted == False,  # noqa: E712
            )
            .order_by(UiJobModel.id.asc())
            .limit(20)
        )
        result = await db.execute(sql)
        rows = result.scalars().all()
        jobs: list[dict[str, Any]] = []
        inst_id = int(agent.id)

        for row in rows:
            dispatch = cls._parse_json(row.dispatch_json)
            if dispatch.get("cancelled") or row.job_status == "cancelled":
                continue
            if dispatch.get("dispatchMode") != "local_agent":
                continue
            instance_ids = [int(x) for x in (dispatch.get("browserInstanceIds") or []) if x is not None]
            if inst_id not in instance_ids:
                continue
            agent_jobs = dict(dispatch.get("agentJobs") or {})
            slot = dict(agent_jobs.get(str(inst_id)) or agent_jobs.get(inst_id) or {})
            state = slot.get("state", "pending")
            if state not in ("pending", "claimed"):
                continue
            if state == "pending":
                slot["state"] = "claimed"
                slot["claimedAt"] = cls._fmt_dt(datetime.now())
                agent_jobs[str(inst_id)] = slot
                dispatch["agentJobs"] = agent_jobs
                row.dispatch_json = json.dumps(dispatch, ensure_ascii=False)
                await db.flush()
            jobs.append(
                {
                    "executionId": str(row.id),
                    "name": row.name,
                    "script": dispatch.get("script") or [],
                    "browser": int(slot.get("browser") or (dispatch.get("browsers") or [1])[0]),
                    "browserRunMode": int(dispatch.get("browserRunMode") or 1),
                    "width": dispatch.get("width") or agent.viewport_width or 1920,
                    "height": dispatch.get("height") or agent.viewport_height or 1080,
                    "cdpUrl": agent.cdp_url or "",
                }
            )
        return jobs

    @classmethod
    async def report_log_service(
        cls,
        db: AsyncSession,
        ctx: LocalAgentContext,
        execution_id: int,
        body: AgentJobReportLogBody,
    ) -> None:
        job = await cls._get_job(db, execution_id)
        runtime = cls._parse_json(job.runtime_json)
        logs = list(runtime.get("runtimeLogs") or [])
        logs.append(
            {
                "time": cls._fmt_dt(datetime.now()),
                "browser": body.browser,
                "message": body.message,
                "agentInstanceId": str(ctx.agent.id),
            }
        )
        runtime["runtimeLogs"] = logs[-500:]
        job.runtime_json = json.dumps(runtime, ensure_ascii=False)
        await db.flush()

    @classmethod
    async def report_step_service(
        cls,
        db: AsyncSession,
        ctx: LocalAgentContext,
        execution_id: int,
        body: AgentJobReportStepBody,
    ) -> None:
        job = await cls._get_job(db, execution_id)
        runtime = cls._parse_json(job.runtime_json)
        steps = list(runtime.get("steps") or [])
        steps.append(
            {
                "stepName": body.step_name,
                "log": body.log,
                "status": body.status,
                "browser": body.browser,
                "beforeImg": body.before_img,
                "afterImg": body.after_img,
                "video": body.video,
                "caseId": body.case_id,
                "assertResult": body.assert_result,
                "time": cls._fmt_dt(datetime.now()),
                "agentInstanceId": str(ctx.agent.id),
            }
        )
        runtime["steps"] = steps[-500:]
        job.runtime_json = json.dumps(runtime, ensure_ascii=False)
        await db.flush()

    @classmethod
    async def complete_job_service(
        cls,
        db: AsyncSession,
        ctx: LocalAgentContext,
        execution_id: int,
        body: AgentJobCompleteBody,
    ) -> None:
        job = await cls._get_job(db, execution_id)
        dispatch = cls._parse_json(job.dispatch_json)
        inst_key = str(ctx.agent.id)
        agent_jobs = dict(dispatch.get("agentJobs") or {})
        slot = dict(agent_jobs.get(inst_key) or {})
        slot["state"] = "done" if body.success else "failed"
        slot["finishedAt"] = cls._fmt_dt(datetime.now())
        slot["message"] = body.message
        agent_jobs[inst_key] = slot
        dispatch["agentJobs"] = agent_jobs

        browsers_done = set(str(x) for x in (dispatch.get("agentInstancesDone") or []))
        browsers_done.add(inst_key)
        dispatch["agentInstancesDone"] = sorted(browsers_done)

        target_ids = [str(int(x)) for x in (dispatch.get("browserInstanceIds") or [])]
        all_done = not target_ids or set(target_ids).issubset(browsers_done)

        if body.video_url:
            videos = dict(dispatch.get("videos") or {})
            videos[str(body.browser)] = body.video_url
            dispatch["videos"] = videos

        job.dispatch_json = json.dumps(dispatch, ensure_ascii=False)

        if all_done and job.job_status == "running":
            if dispatch.get("cancelled"):
                job.job_status = "cancelled"
            else:
                job.job_status = "failed" if not body.success else "passed"
            summary = cls._parse_json(job.result_summary)
            summary.update(
                {
                    "success": body.success,
                    "message": body.message,
                    "finishedAt": datetime.now().isoformat(),
                    "agentId": ctx.agent.id,
                }
            )
            job.result_summary = json.dumps(summary, ensure_ascii=False)
            if job.job_status in {"passed", "failed"}:
                await ensure_job_report(db, job=job, status=job.job_status, summary=summary)
        await db.flush()

    @classmethod
    async def upload_artifact_service(
        cls,
        ctx: LocalAgentContext,
        execution_id: int,
        browser: int,
        filename: str,
        content: bytes,
    ) -> dict[str, str]:
        base = settings.STATIC_ROOT / "upload" / "uitest" / "execution" / str(execution_id) / str(browser)
        base.mkdir(parents=True, exist_ok=True)
        safe_name = Path(filename).name
        path = base / safe_name
        path.write_bytes(content)
        url = f"{settings.STATIC_URL}/upload/uitest/execution/{execution_id}/{browser}/{safe_name}"
        return {"url": url}

    @classmethod
    async def sweep_stale_agents_service(cls, db: AsyncSession) -> int:
        cutoff = datetime.now() - timedelta(seconds=HEARTBEAT_TIMEOUT_SECONDS)
        sql = select(UiAgentModel).where(
            UiAgentModel.is_deleted == False,  # noqa: E712
            UiAgentModel.agent_status.in_(["online", "busy"]),
        )
        result = await db.execute(sql)
        rows = result.scalars().all()
        count = 0
        for row in rows:
            labels = cls._parse_json(row.labels_json)
            if labels.get("source") != "local_python_agent":
                continue
            if row.updated_time and row.updated_time < cutoff:
                row.agent_status = "offline"
                count += 1
        if count:
            await db.flush()
        return count

    @classmethod
    async def _get_job(cls, db: AsyncSession, execution_id: int) -> UiJobModel:
        sql = select(UiJobModel).where(
            UiJobModel.id == execution_id,
            UiJobModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        job = result.scalar_one_or_none()
        if not job:
            raise CustomException(msg="执行任务不存在")
        return job

    @classmethod
    def build_dispatch_payload(
        cls,
        *,
        instance_ids: list[int],
        script: list[dict[str, Any]],
        browsers: list[int] | None = None,
        browser_run_mode: int = 1,
        width: int = 1920,
        height: int = 1080,
        agent_browser_map: dict[str, int] | None = None,
    ) -> dict[str, Any]:
        browser_list = browsers or [1]
        agent_jobs: dict[str, dict[str, Any]] = {}
        for inst_id in instance_ids:
            browser_code = int((agent_browser_map or {}).get(str(inst_id), browser_list[0]))
            agent_jobs[str(inst_id)] = {"state": "pending", "browser": browser_code}
        return {
            "dispatchMode": "local_agent",
            "browserInstanceIds": instance_ids,
            "script": script,
            "browserRunMode": int(browser_run_mode),
            "browsers": browser_list,
            "width": width,
            "height": height,
            "agentJobs": agent_jobs,
            "agentInstancesDone": [],
        }
