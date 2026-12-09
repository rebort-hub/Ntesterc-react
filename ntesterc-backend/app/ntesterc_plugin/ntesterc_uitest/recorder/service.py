# @author: ntesterc

from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_constant import RET
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..case.crud import UiCaseCRUD
from ..case.schema import UiCaseCreateSchema, UiCaseOutSchema
from ..engine.flow_normalizer import default_flow_data
from ..engine.script_builder import script_to_steps_json
from ..project.crud import UiProjectCRUD
from ..agent.crud import UiAgentCRUD
from ..browser_remote.crud import UiBrowserRemoteCRUD
from .action_adapter import raw_actions_to_recorder_steps
from .codegen_parser import CODEGEN_PRESETS, build_codegen_command, parse_playwright_codegen_script
from .crud import UiRecorderSessionCRUD, UiRecorderStepCRUD
from .embed_delegate import (
    assign_agent_embed_task,
    clear_agent_embed_task,
    enqueue_agent_debug_step,
    enqueue_agent_pointer,
    set_agent_embed_command,
    store_debug_result,
    wait_debug_result,
)
from .embed_engine import embed_recorder_manager
from .playwright_loop import format_playwright_error
from .embed_step_runner import recorder_step_row_to_dict
from .step_converter import recorder_steps_to_platform_script
from .model import UiRecorderSessionModel, UiRecorderStepModel
from .schema import (
    UiRecorderDebugAgentResultSchema,
    UiRecorderDebugExecuteSchema,
    UiRecorderDebugStartSchema,
    UiRecorderEmbedPointerSchema,
    UiRecorderImportSchema,
    UiRecorderSessionCreateSchema,
    UiRecorderSessionOutSchema,
    UiRecorderSessionQueryParam,
    UiRecorderStepBatchPushSchema,
    UiRecorderStepPushSchema,
    UiRecorderStepUpdateSchema,
)


class UiRecorderService:
    """Chrome 插件 UI 步骤录制服务"""

    @staticmethod
    def _normalize_embed_start_url(url: str) -> str:
        from urllib.parse import urlparse

        raw = (url or "").strip()
        if not raw:
            return ""
        lowered = raw.lower()
        if lowered in {"about:blank", "chrome://new-tab-page/"} or lowered.startswith(
            ("about:", "chrome://", "devtools://")
        ):
            return ""
        normalized = raw if raw.startswith(("http://", "https://")) else f"https://{raw}"
        parsed = urlparse(normalized)
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            return ""
        return normalized

    @staticmethod
    def _get_session_start_url(session: UiRecorderSessionModel) -> str:
        try:
            meta = json.loads(session.session_meta or "{}")
        except json.JSONDecodeError:
            return ""
        return str(meta.get("start_url") or "").strip()

    @staticmethod
    def _session_out(obj: Any) -> dict:
        data = UiRecorderSessionOutSchema.model_validate(obj).model_dump()
        label = ""
        recorder_type = "browser"
        capture_source = "chrome_extension"
        start_url = ""
        target_meta: dict[str, Any] = {}
        try:
            meta = json.loads(obj.session_meta or "{}")
            label = str(meta.get("label") or "").strip()
            recorder_type = str(meta.get("recorder_type") or "browser").strip() or "browser"
            capture_source = str(meta.get("capture_source") or "chrome_extension").strip() or "chrome_extension"
            start_url = str(meta.get("start_url") or "").strip()
            target_meta = meta.get("target_meta") if isinstance(meta.get("target_meta"), dict) else {}
        except json.JSONDecodeError:
            label = ""
        data["label"] = label
        data["recorder_type"] = recorder_type
        data["capture_source"] = capture_source
        data["start_url"] = start_url
        data["target_meta"] = target_meta
        return data

    @staticmethod
    def _step_out(obj: Any) -> dict:
        return {
            "id": obj.id,
            "session_id": obj.session_id,
            "step_order": obj.step_order,
            "action": obj.action,
            "selector": json.loads(obj.selector_json) if obj.selector_json else {},
            "value": obj.value,
            "page_url": obj.page_url,
            "screenshot_url": obj.screenshot_url,
            "recorded_at": obj.recorded_at,
            "meta": json.loads(obj.step_meta) if obj.step_meta else {},
        }

    @classmethod
    async def create_session_service(cls, auth: AuthSchema, data: UiRecorderSessionCreateSchema) -> dict:
        project = await UiProjectCRUD(auth).get_obj_by_id_crud(id=data.project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        session_key = uuid.uuid4().hex
        recorder_token = uuid.uuid4().hex
        expires_at = datetime.now() + timedelta(minutes=data.ttl_minutes)
        recorder_type = (data.recorder_type or "browser").strip().lower()
        if recorder_type not in {"visual", "browser", "desktop"}:
            recorder_type = "browser"
        capture_source = (data.capture_source or "chrome_extension").strip().lower()
        if capture_source not in {"chrome_extension", "playwright_codegen", "server_embed"}:
            capture_source = "chrome_extension"
        session_meta = {
            "label": data.label or "",
            "recorder_type": recorder_type,
            "capture_source": capture_source,
            "start_url": (data.start_url or "").strip(),
            "target_meta": data.target_meta or {},
        }
        row = UiRecorderSessionModel(
            project_id=data.project_id,
            session_key=session_key,
            recorder_token=recorder_token,
            session_status="active",
            expires_at=expires_at,
            step_count=0,
            session_meta=json.dumps(session_meta, ensure_ascii=False),
        )
        auth.db.add(row)
        await auth.db.flush()
        return cls._session_out(row)

    @classmethod
    async def list_sessions_service(
        cls, auth: AuthSchema, search: UiRecorderSessionQueryParam | None = None
    ) -> list[dict]:
        rows = await UiRecorderSessionCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"id": "desc"}],
        )
        return [cls._session_out(row) for row in rows]

    @classmethod
    async def list_steps_service(cls, auth: AuthSchema, session_key: str) -> list[dict]:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id)
        return [cls._step_out(row) for row in rows]

    @classmethod
    async def update_step_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        step_id: int,
        data: UiRecorderStepUpdateSchema,
    ) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=5000)
        row = next((r for r in rows if r.id == step_id), None)
        if not row:
            raise CustomException(msg="步骤不存在")
        if data.action is not None:
            row.action = data.action.strip() or row.action
        if data.value is not None:
            row.value = data.value
        if data.selector is not None:
            row.selector_json = json.dumps(data.selector, ensure_ascii=False)
        await auth.db.flush()
        return cls._step_out(row)

    @classmethod
    async def delete_step_service(cls, auth: AuthSchema, session_key: str, step_id: int) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=5000)
        row = next((r for r in rows if r.id == step_id), None)
        if not row:
            raise CustomException(msg="步骤不存在")
        await UiRecorderStepCRUD(auth).delete(ids=[row.id])
        remaining = [r for r in rows if r.id != step_id]
        for index, item in enumerate(remaining, start=1):
            item.step_order = index
        session.step_count = len(remaining)
        await auth.db.flush()
        return {"session_key": session_key, "deleted": step_id, "step_count": session.step_count}

    @classmethod
    async def clear_steps_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        await UiRecorderStepCRUD(auth).delete_by_session_crud(session.id)
        session.step_count = 0
        await auth.db.flush()
        return {"session_key": session_key, "cleared": True, "step_count": 0}

    @classmethod
    async def close_session_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        if session.session_status == "active":
            session.session_status = "closed"
            await auth.db.flush()
        return cls._session_out(session)

    @classmethod
    async def delete_session_service(cls, auth: AuthSchema, session_key: str) -> bool:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        await UiRecorderSessionCRUD(auth).delete_obj_crud(ids=[session.id])
        return True

    @classmethod
    async def _resolve_session_by_token(
        cls, db: AsyncSession, session_key: str, recorder_token: str | None
    ) -> UiRecorderSessionModel:
        if not recorder_token:
            raise CustomException(
                msg="缺少 X-Recorder-Token",
                code=RET.UNAUTHORIZED.code,
                status_code=401,
            )
        sql = select(UiRecorderSessionModel).where(
            UiRecorderSessionModel.session_key == session_key,
            UiRecorderSessionModel.recorder_token == recorder_token,
            UiRecorderSessionModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        session = result.scalar_one_or_none()
        if not session:
            raise CustomException(
                msg="录制会话无效",
                code=RET.NOT_FOUND.code,
                status_code=404,
            )
        if session.session_status != "active":
            raise CustomException(
                msg="录制会话已关闭",
                code=RET.GONE.code,
                status_code=410,
            )
        if session.expires_at and session.expires_at < datetime.now():
            session.session_status = "expired"
            await db.flush()
            raise CustomException(
                msg="录制会话已过期",
                code=RET.GONE.code,
                status_code=410,
            )
        return session

    @classmethod
    async def push_steps_public_service(
        cls,
        db: AsyncSession,
        session_key: str,
        data: UiRecorderStepBatchPushSchema,
        recorder_token: str | None,
    ) -> dict:
        session = await cls._resolve_session_by_token(db, session_key, recorder_token)
        added = 0
        for item in data.steps:
            await cls._add_step(db, session, item)
            added += 1
        session.step_count = int(session.step_count or 0) + added
        await db.flush()
        return {"session_key": session_key, "added": added, "step_count": session.step_count}

    @classmethod
    async def push_steps_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        data: UiRecorderStepBatchPushSchema,
    ) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        if not data.steps:
            raise CustomException(msg="请提供至少一个步骤")
        existing = await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id)
        base_order = max([int(row.step_order or 0) for row in existing], default=0)
        added = 0
        for item in data.steps:
            order = int(item.step_order or 0) or base_order + added + 1
            payload = UiRecorderStepPushSchema(
                step_order=order,
                action=item.action,
                selector=item.selector,
                value=item.value,
                page_url=item.page_url,
                screenshot_url=item.screenshot_url,
                recorded_at=item.recorded_at,
                meta=item.meta,
            )
            await cls._add_step(auth.db, session, payload)
            added += 1
        session.step_count = int(session.step_count or 0) + added
        await auth.db.flush()
        return {"session_key": session_key, "added": added, "step_count": session.step_count}

    @classmethod
    async def _add_step(
        cls, db: AsyncSession, session: UiRecorderSessionModel, item: UiRecorderStepPushSchema
    ) -> None:
        row = UiRecorderStepModel(
            session_id=session.id,
            step_order=item.step_order,
            action=item.action,
            selector_json=json.dumps(item.selector or {}, ensure_ascii=False),
            value=item.value,
            page_url=item.page_url,
            screenshot_url=item.screenshot_url,
            recorded_at=item.recorded_at or datetime.now(),
            step_meta=json.dumps(item.meta or {}, ensure_ascii=False),
        )
        db.add(row)

    @classmethod
    def _rows_to_recorder_dicts(cls, rows: list[UiRecorderStepModel]) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for row in rows:
            items.append(
                {
                    "action": row.action,
                    "selector": json.loads(row.selector_json) if row.selector_json else {},
                    "value": row.value,
                    "page_url": row.page_url,
                    "screenshot_url": row.screenshot_url,
                    "recorded_at": row.recorded_at.isoformat() if row.recorded_at else None,
                    "meta": json.loads(row.step_meta) if row.step_meta else {},
                }
            )
        return items

    @classmethod
    def _build_flow_data(cls, platform_script: list[dict[str, Any]], base_url: str | None) -> str:
        flow_payload = default_flow_data(base_url=str(base_url or ""))
        flow_payload["script"] = platform_script
        return json.dumps(flow_payload, ensure_ascii=False)

    @classmethod
    async def list_codegen_presets_service(cls) -> dict:
        return {"presets": CODEGEN_PRESETS}

    @classmethod
    async def parse_codegen_script_service(cls, script: str) -> dict:
        steps = parse_playwright_codegen_script(script)
        return {"parsed": len(steps), "steps": steps}

    @classmethod
    async def import_codegen_script_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        script: str,
        *,
        replace_existing: bool = False,
    ) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        parsed = parse_playwright_codegen_script(script)
        if not parsed:
            raise CustomException(msg="未能从脚本中解析出步骤，请确认内容为 Playwright codegen 输出")

        if replace_existing:
            await UiRecorderStepCRUD(auth).delete_by_session_crud(session.id)
            session.step_count = 0

        existing_rows = await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id)
        base_order = max([int(row.step_order or 0) for row in existing_rows], default=0)
        added = 0
        for item in parsed:
            payload = UiRecorderStepPushSchema(
                step_order=base_order + int(item.get("step_order") or added + 1),
                action=str(item.get("action") or "click"),
                selector=item.get("selector") if isinstance(item.get("selector"), dict) else {},
                value=item.get("value"),
                page_url=item.get("page_url"),
                meta=item.get("meta") if isinstance(item.get("meta"), dict) else {"source": "playwright_codegen"},
            )
            await cls._add_step(auth.db, session, payload)
            added += 1
        session.step_count = int(session.step_count or 0) + added

        try:
            meta = json.loads(session.session_meta or "{}")
        except json.JSONDecodeError:
            meta = {}
        meta["capture_source"] = "playwright_codegen"
        session.session_meta = json.dumps(meta, ensure_ascii=False)
        await auth.db.flush()
        return {"session_key": session_key, "added": added, "step_count": session.step_count}

    @classmethod
    def build_codegen_command_service(
        cls,
        *,
        url: str = "",
        target: str = "playwright-test",
        output_file: str = "recorded.spec.ts",
    ) -> dict:
        return {
            "command": build_codegen_command(url=url, target=target, output_file=output_file),
            "target": target,
            "output_file": output_file,
        }

    @classmethod
    async def _append_steps_to_session(
        cls,
        auth: AuthSchema,
        session: UiRecorderSessionModel,
        steps: list[dict[str, Any]],
        *,
        page_url: str = "",
        screenshot_url: str | None = None,
    ) -> int:
        if not steps:
            return 0
        existing = await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id)
        base_order = max([int(row.step_order or 0) for row in existing], default=0)
        added = 0
        for step in steps:
            payload = UiRecorderStepPushSchema(
                step_order=base_order + added + 1,
                action=str(step.get("action") or "click"),
                selector=step.get("selector") if isinstance(step.get("selector"), dict) else {},
                value=step.get("value"),
                page_url=step.get("page_url") or page_url or None,
                screenshot_url=screenshot_url,
                meta=step.get("meta") if isinstance(step.get("meta"), dict) else {"source": "server_embed"},
            )
            await cls._add_step(auth.db, session, payload)
            added += 1
        session.step_count = int(session.step_count or 0) + added
        await auth.db.flush()
        return added

    @classmethod
    async def _update_session_embed_meta(
        cls,
        session: UiRecorderSessionModel,
        *,
        capture_source: str = "server_embed",
        embed_mode: str,
        embed_target: dict[str, Any],
    ) -> None:
        try:
            meta = json.loads(session.session_meta or "{}")
        except json.JSONDecodeError:
            meta = {}
        meta["capture_source"] = capture_source
        meta["embed_mode"] = embed_mode
        meta["embed_target"] = embed_target
        session.session_meta = json.dumps(meta, ensure_ascii=False)

    @classmethod
    async def start_embed_recording_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        *,
        url: str | None,
        agent_id: int | None,
        browser_remote_id: int | None,
        cdp_url: str | None,
        headless: bool,
        redis: Any = None,
    ) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        if session.session_status != "active":
            raise CustomException(msg="录制会话已关闭")

        start_url = (url or "").strip()
        resolved_cdp = (cdp_url or "").strip()

        if browser_remote_id:
            remote = await UiBrowserRemoteCRUD(auth).get_obj_by_id_crud(id=browser_remote_id)
            if not remote:
                raise CustomException(msg="远程浏览器不存在")
            if not remote.is_active:
                raise CustomException(msg="远程浏览器未启用")
            resolved_cdp = (remote.endpoint_url or "").strip()
            if not resolved_cdp:
                raise CustomException(msg="远程浏览器未配置 CDP 地址")

        if agent_id:
            agent = await UiAgentCRUD(auth).get_obj_by_id_crud(id=agent_id)
            if not agent:
                raise CustomException(msg="执行节点不存在")
            if agent.agent_status not in {"online", "busy"}:
                raise CustomException(msg="执行节点未在线，请先在浏览器实例页启动 Agent")
            if not redis:
                raise CustomException(msg="Redis 不可用，无法下发 Agent 录制任务")
            await assign_agent_embed_task(
                redis,
                agent_id=agent_id,
                session_key=session_key,
                recorder_token=session.recorder_token,
                url=start_url,
                command="start",
                headless=headless,
            )
            await cls._update_session_embed_meta(
                session,
                embed_mode="agent",
                embed_target={"agent_id": agent_id, "cdp_url": agent.cdp_url or ""},
            )
            await auth.db.flush()
            return {
                "session_key": session_key,
                "mode": "agent",
                "agent_id": agent_id,
                "url": start_url,
                "message": "已向 Agent 下发录制任务，步骤将自动同步",
            }

        raw_url = cls._get_session_start_url(session) if url is None else str(url).strip()
        start_url = cls._normalize_embed_start_url(raw_url)
        if resolved_cdp:
            if not start_url and raw_url:
                raise CustomException(msg="起始网址无效（CDP 预览可留空以展示当前页面，或填写 https://...）")
        elif not start_url:
            raise CustomException(msg="请先填写有效的起始网址（如 https://example.com）")

        if resolved_cdp:
            try:
                result = await embed_recorder_manager.start(
                    session_key,
                    url=start_url,
                    cdp_url=resolved_cdp,
                    headless=headless,
                )
            except ModuleNotFoundError as exc:
                raise CustomException(msg=str(exc)) from exc
            except Exception as exc:
                raise CustomException(msg=f"连接 CDP 失败: {format_playwright_error(exc)}") from exc
            await cls._update_session_embed_meta(
                session,
                embed_mode="cdp",
                embed_target={"cdp_url": resolved_cdp, "browser_remote_id": browser_remote_id},
            )
            await auth.db.flush()
            return {**result, "mode": "cdp"}

        try:
            result = await embed_recorder_manager.start(session_key, url=start_url, headless=headless)
        except ModuleNotFoundError as exc:
            raise CustomException(msg=str(exc)) from exc
        except Exception as exc:
            raise CustomException(msg=f"启动浏览器失败: {format_playwright_error(exc)}") from exc
        await cls._update_session_embed_meta(
            session,
            embed_mode="server",
            embed_target={"headless": headless},
        )
        await auth.db.flush()
        return {**result, "mode": "server"}

    @classmethod
    async def poll_embed_recording_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        try:
            meta = json.loads(session.session_meta or "{}")
        except json.JSONDecodeError:
            meta = {}
        if meta.get("embed_mode") == "agent":
            return {
                "session_key": session_key,
                "mode": "agent",
                "added": 0,
                "url": "",
                "screenshot": "",
                "step_count": session.step_count,
                "message": "Agent 模式由本地节点推送步骤",
            }

        polled = await embed_recorder_manager.poll(session_key)
        raw_actions = polled.get("actions") or []
        page_url = str(polled.get("url") or "")
        screenshot = str(polled.get("screenshot") or "")
        steps = raw_actions_to_recorder_steps(raw_actions, page_url=page_url)
        added = await cls._append_steps_to_session(
            auth,
            session,
            steps,
            page_url=page_url,
            screenshot_url=screenshot[:1024] if screenshot.startswith("data:") else None,
        )
        return {
            "session_key": session_key,
            "mode": meta.get("embed_mode") or "server",
            "added": added,
            "url": page_url,
            "screenshot": screenshot,
            "tabs": polled.get("tabs") or [],
            "active_tab_index": polled.get("active_tab_index", 0),
            "step_count": session.step_count,
        }

    @classmethod
    async def embed_browser_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        *,
        action: str,
        url: str | None = None,
        index: int | None = None,
    ) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        try:
            meta = json.loads(session.session_meta or "{}")
        except json.JSONDecodeError:
            meta = {}
        if meta.get("embed_mode") == "agent":
            raise CustomException(msg="Agent 模式请在本机浏览器中操作标签与地址栏")
        try:
            result = await embed_recorder_manager.browser_control(
                session_key,
                action=action,
                url=(url or "").strip(),
                index=index,
            )
        except RuntimeError as exc:
            raise CustomException(msg=str(exc)) from exc
        except Exception as exc:
            raise CustomException(msg=f"浏览器操作失败: {format_playwright_error(exc)}") from exc
        return {**result, "mode": meta.get("embed_mode") or "server"}

    @classmethod
    async def embed_pointer_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        data: UiRecorderEmbedPointerSchema,
        *,
        redis: Any = None,
    ) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        try:
            meta = json.loads(session.session_meta or "{}")
        except json.JSONDecodeError:
            meta = {}
        action = (data.action or "click").strip().lower()
        if action not in {"click", "pick"}:
            raise CustomException(msg="不支持的 pointer 动作")
        embed_mode = meta.get("embed_mode") or "server"
        if embed_mode == "agent":
            target = meta.get("embed_target") or {}
            agent_id = target.get("agent_id")
            if not agent_id:
                raise CustomException(msg="未找到 Agent 录制目标")
            if not redis:
                raise CustomException(msg="Redis 不可用，无法下发反控指令")
            await enqueue_agent_pointer(
                redis,
                agent_id=int(agent_id),
                session_key=session_key,
                action=action,
                x=data.x,
                y=data.y,
                viewport_width=data.viewport_width,
                viewport_height=data.viewport_height,
            )
            return {
                "mode": "agent",
                "queued": True,
                "action": action,
                "x": data.x,
                "y": data.y,
            }
        try:
            result = await embed_recorder_manager.pointer_at(
                session_key,
                x=data.x,
                y=data.y,
                action=action,
            )
        except RuntimeError as exc:
            raise CustomException(msg=str(exc)) from exc
        if action == "click" and result.get("url"):
            polled = await embed_recorder_manager.poll(session_key)
            raw_actions = polled.get("actions") or []
            page_url = str(polled.get("url") or result.get("url") or "")
            screenshot = str(polled.get("screenshot") or "")
            steps = raw_actions_to_recorder_steps(raw_actions, page_url=page_url)
            await cls._append_steps_to_session(
                auth,
                session,
                steps,
                page_url=page_url,
                screenshot_url=screenshot[:1024] if screenshot.startswith("data:") else None,
            )
        return {**result, "mode": embed_mode, "queued": False}

    @classmethod
    async def capture_embed_elements_service(cls, auth: AuthSchema, session_key: str, limit: int = 200) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        try:
            meta = json.loads(session.session_meta or "{}")
        except json.JSONDecodeError:
            meta = {}
        if meta.get("embed_mode") == "agent":
            raise CustomException(msg="Agent 模式请使用实时画面拾取，或切换服务端/CDP 模式后抓取")
        result = await embed_recorder_manager.capture_elements(session_key, limit=limit)
        if not result.get("elements"):
            raise CustomException(msg="未抓取到元素，请先启动嵌入式录制并打开目标页面")
        return result

    @classmethod
    async def stop_embed_recording_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        *,
        agent_id: int | None = None,
        redis: Any = None,
    ) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        try:
            meta = json.loads(session.session_meta or "{}")
        except json.JSONDecodeError:
            meta = {}
        target_agent = agent_id or (meta.get("embed_target") or {}).get("agent_id")
        if meta.get("embed_mode") == "agent" and target_agent and redis:
            await set_agent_embed_command(
                redis,
                int(target_agent),
                session_key,
                session.recorder_token,
                command="stop",
            )
        await embed_recorder_manager.stop(session_key)
        if target_agent and redis:
            await clear_agent_embed_task(redis, int(target_agent), session_key)
        return {"session_key": session_key, "stopped": True}

    @classmethod
    async def import_steps_service(
        cls, auth: AuthSchema, session_key: str, data: UiRecorderImportSchema
    ) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=1000)
        if data.import_all:
            targets = list(rows)
        else:
            id_set = set(data.step_ids)
            targets = [row for row in rows if row.id in id_set]
        if not targets:
            raise CustomException(msg="没有可导入的录制步骤")

        label = ""
        try:
            meta = json.loads(session.session_meta or "{}")
            label = str(meta.get("label") or "").strip()
        except json.JSONDecodeError:
            label = ""

        case_name = (data.case_name or label or "录制用例").strip()[:128]
        case_code = (data.case_code or f"REC-{uuid.uuid4().hex[:10]}").strip()[:64]
        base_url = data.base_url
        if not base_url:
            for row in targets:
                if row.page_url:
                    base_url = row.page_url
                    break

        recorder_rows = cls._rows_to_recorder_dicts(targets)
        platform_script = recorder_steps_to_platform_script(recorder_rows)
        flow_data = cls._build_flow_data(platform_script, base_url)

        payload = UiCaseCreateSchema(
            project_id=session.project_id,
            name=case_name,
            code=case_code,
            base_url=base_url,
            steps_json=script_to_steps_json(platform_script),
            flow_data=flow_data,
            case_status="draft",
        )
        obj = await UiCaseCRUD(auth).create_obj_crud(data=payload)
        if not obj:
            raise CustomException(msg="导入用例失败")
        case_out = UiCaseOutSchema.model_validate(obj).model_dump()
        return {"imported": len(targets), "case": case_out}

    @classmethod
    def _session_meta(cls, session: UiRecorderSessionModel) -> dict[str, Any]:
        try:
            meta = json.loads(session.session_meta or "{}")
            return meta if isinstance(meta, dict) else {}
        except json.JSONDecodeError:
            return {}

    @classmethod
    def _first_navigate_url(cls, rows: list[UiRecorderStepModel], fallback: str = "") -> str:
        for row in rows:
            action = str(row.action or "").lower()
            if action in {"goto", "open", "navigate"}:
                url = str(row.value or row.page_url or "").strip()
                if url:
                    return url
        return fallback.strip()

    @classmethod
    async def export_flow_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = list(await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=1000))
        if not rows:
            raise CustomException(msg="暂无录制步骤")
        meta = cls._session_meta(session)
        base_url = str(meta.get("start_url") or "").strip() or cls._first_navigate_url(rows)
        recorder_rows = cls._rows_to_recorder_dicts(rows)
        platform_script = recorder_steps_to_platform_script(recorder_rows)
        flow_data = cls._build_flow_data(platform_script, base_url)
        return {
            "session_key": session_key,
            "step_count": len(rows),
            "base_url": base_url,
            "flow_data": flow_data,
            "steps_json": script_to_steps_json(platform_script),
        }

    @classmethod
    async def debug_start_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        *,
        url: str | None,
        redis: Any = None,
    ) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = list(await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=1000))
        if not rows:
            raise CustomException(msg="暂无步骤可调试")
        meta = cls._session_meta(session)
        start_url = (url or "").strip() or cls._first_navigate_url(rows, str(meta.get("start_url") or ""))
        embed_mode = str(meta.get("embed_mode") or "server")
        embed_recorder_manager.clear_debug_stop(session_key)

        if embed_mode == "agent":
            target = meta.get("embed_target") or {}
            agent_id = target.get("agent_id")
            if not agent_id:
                raise CustomException(msg="未找到 Agent 录制目标，请先启动服务端注入录制")
            if not redis:
                raise CustomException(msg="Redis 不可用，无法下发 Agent 调试任务")
            await assign_agent_embed_task(
                redis,
                agent_id=int(agent_id),
                session_key=session_key,
                recorder_token=session.recorder_token,
                url=start_url,
                command="start",
                headless=bool(target.get("headless")),
            )
            return {
                "session_key": session_key,
                "mode": "agent",
                "url": start_url,
                "screenshot": "",
                "step_count": len(rows),
                "message": "已向 Agent 下发调试浏览器任务",
            }

        target = meta.get("embed_target") or {}
        cdp_url = str(target.get("cdp_url") or "").strip()
        if not embed_recorder_manager.is_running(session_key):
            try:
                await embed_recorder_manager.start(
                    session_key,
                    url=start_url,
                    cdp_url=cdp_url,
                    headless=bool(target.get("headless")),
                )
            except Exception as exc:
                raise CustomException(msg=f"启动调试浏览器失败: {format_playwright_error(exc)}") from exc
        snap = await embed_recorder_manager.debug_snapshot(session_key)
        return {
            "session_key": session_key,
            "mode": embed_mode,
            "step_count": len(rows),
            **snap,
        }

    @classmethod
    async def debug_execute_step_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        data: UiRecorderDebugExecuteSchema,
        *,
        redis: Any = None,
    ) -> dict:
        if embed_recorder_manager.debug_stop_requested(session_key):
            raise CustomException(msg="调试已停止")
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await UiRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=5000)
        row = next((r for r in rows if r.id == data.step_id), None)
        if not row:
            raise CustomException(msg="步骤不存在")
        step_dict = recorder_step_row_to_dict(row)
        meta = cls._session_meta(session)
        embed_mode = str(meta.get("embed_mode") or "server")

        if embed_mode == "agent":
            target = meta.get("embed_target") or {}
            agent_id = target.get("agent_id")
            if not agent_id or not redis:
                raise CustomException(msg="Agent 调试不可用，请确认 Agent 在线")
            request_id = uuid.uuid4().hex
            await enqueue_agent_debug_step(
                redis,
                agent_id=int(agent_id),
                session_key=session_key,
                step=step_dict,
                request_id=request_id,
            )
            waited = await wait_debug_result(redis, request_id, timeout_seconds=90)
            if not waited:
                raise CustomException(msg="Agent 单步执行超时，请确认 Agent 在线且嵌入式录制已启动")
            return {"step_id": row.id, "step_order": row.step_order, "result": waited}

        try:
            result = await embed_recorder_manager.execute_step(session_key, step_dict)
        except RuntimeError as exc:
            raise CustomException(msg=str(exc)) from exc
        return {"step_id": row.id, "step_order": row.step_order, "result": result}

    @classmethod
    async def debug_stop_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        embed_recorder_manager.request_debug_stop(session_key)
        return {"session_key": session_key, "stopped": True}

    @classmethod
    async def debug_reset_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await UiRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        embed_recorder_manager.clear_debug_stop(session_key)
        snap = await embed_recorder_manager.debug_snapshot(session_key)
        return {"session_key": session_key, "reset": True, **snap}

    @classmethod
    async def store_agent_debug_result_public_service(
        cls,
        db: AsyncSession,
        session_key: str,
        recorder_token: str | None,
        data: UiRecorderDebugAgentResultSchema,
        *,
        redis: Any = None,
    ) -> dict:
        await cls._resolve_session_by_token(db, session_key, recorder_token)
        if not redis:
            raise CustomException(msg="Redis 不可用")
        await store_debug_result(redis, data.request_id, data.result)
        return {"request_id": data.request_id, "stored": True}
