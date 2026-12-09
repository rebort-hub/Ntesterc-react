# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta
from typing import Any

from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_constant import RET
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..case.crud import AppCaseCRUD
from ..case.schema import AppCaseCreateSchema, AppCaseOutSchema
from ..device.crud import AppDeviceCRUD
from ..engine.step_execute import build_step_runner_for_device, dump_ui_tree_for_device
from ..engine.flow_normalizer import flow_data_to_steps_json
from ..engine.uiautomator_tree_parser import find_element_at_point, flatten_ui_tree
from ..project.crud import AppProjectCRUD
from .debug_step_runner import execute_recorder_step_on_device
from .action_adapter import control_event_to_recorder_step
from .crud import AppRecorderSessionCRUD, AppRecorderStepCRUD
from .model import AppRecorderSessionModel, AppRecorderStepModel
from .schema import (
    AppRecorderCaptureSchema,
    AppRecorderDebugExecuteSchema,
    AppRecorderImportSchema,
    AppRecorderReorderStepsSchema,
    AppRecorderSessionCreateSchema,
    AppRecorderSessionOutSchema,
    AppRecorderSessionPatchSchema,
    AppRecorderSessionQueryParam,
    AppRecorderStepBatchPushSchema,
    AppRecorderStepPushSchema,
    AppRecorderStepUpdateSchema,
)
from .step_converter import recorder_steps_to_flow_nodes


class AppRecorderService:
    """APP 设备操作录制服务"""

    @staticmethod
    def _default_flow_data(nodes: list[dict[str, Any]]) -> str:
        return json.dumps({"version": 1, "nodes": nodes, "script": [], "variables": []}, ensure_ascii=False)

    @staticmethod
    def _session_meta_dict(session: AppRecorderSessionModel) -> dict[str, Any]:
        try:
            meta = json.loads(session.session_meta or "{}")
            return meta if isinstance(meta, dict) else {}
        except json.JSONDecodeError:
            return {}

    @classmethod
    def _session_out(cls, obj: AppRecorderSessionModel) -> dict:
        data = AppRecorderSessionOutSchema.model_validate(obj).model_dump()
        meta = cls._session_meta_dict(obj)
        data["label"] = str(meta.get("label") or "").strip()
        data["device_id"] = meta.get("device_id")
        data["package_name"] = str(meta.get("package_name") or "").strip()
        data["platform"] = str(meta.get("platform") or "android").strip()
        data["capture_source"] = str(meta.get("capture_source") or "device_mirror").strip()
        data["recording"] = bool(meta.get("recording"))
        return data

    @staticmethod
    def _step_out(obj: AppRecorderStepModel) -> dict:
        return {
            "id": obj.id,
            "session_id": obj.session_id,
            "step_order": obj.step_order,
            "action": obj.action,
            "locator": json.loads(obj.locator_json) if obj.locator_json else {},
            "value": obj.value,
            "package_name": obj.package_name,
            "screenshot_url": obj.screenshot_url,
            "recorded_at": obj.recorded_at,
            "meta": json.loads(obj.step_meta) if obj.step_meta else {},
        }

    @classmethod
    async def create_session_service(cls, auth: AuthSchema, data: AppRecorderSessionCreateSchema) -> dict:
        project = await AppProjectCRUD(auth).get_obj_by_id_crud(id=data.project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        session_key = uuid.uuid4().hex
        recorder_token = uuid.uuid4().hex
        expires_at = datetime.now() + timedelta(minutes=data.ttl_minutes)
        capture_source = (data.capture_source or "device_mirror").strip().lower()
        if capture_source not in {"device_mirror", "manual"}:
            capture_source = "device_mirror"
        session_meta = {
            "label": data.label or "",
            "device_id": data.device_id,
            "package_name": (data.package_name or "").strip(),
            "platform": (data.platform or "android").strip(),
            "capture_source": capture_source,
            "recording": False,
        }
        row = AppRecorderSessionModel(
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
        cls, auth: AuthSchema, search: AppRecorderSessionQueryParam | None = None
    ) -> list[dict]:
        rows = await AppRecorderSessionCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"id": "desc"}],
        )
        return [cls._session_out(row) for row in rows]

    @classmethod
    async def list_steps_service(cls, auth: AuthSchema, session_key: str) -> list[dict]:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await AppRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id)
        return [cls._step_out(row) for row in rows]

    @classmethod
    async def start_recording_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await cls._require_active_session(auth, session_key)
        meta = cls._session_meta_dict(session)
        meta["recording"] = True
        meta["recording_started_at"] = datetime.now().isoformat()
        session.session_meta = json.dumps(meta, ensure_ascii=False)
        await auth.db.flush()
        return cls._session_out(session)

    @classmethod
    async def stop_recording_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await cls._require_active_session(auth, session_key)
        meta = cls._session_meta_dict(session)
        meta["recording"] = False
        session.session_meta = json.dumps(meta, ensure_ascii=False)
        await auth.db.flush()
        return cls._session_out(session)

    @classmethod
    async def capture_event_service(
        cls, auth: AuthSchema, session_key: str, data: AppRecorderCaptureSchema
    ) -> dict:
        session = await cls._require_active_session(auth, session_key)
        meta = cls._session_meta_dict(session)
        if not meta.get("recording"):
            return {"session_key": session_key, "captured": False, "reason": "not_recording"}
        raw = data.model_dump(by_alias=True, exclude_none=True)
        step = control_event_to_recorder_step(raw)
        if not step:
            return {"session_key": session_key, "captured": False, "reason": "unsupported_action"}
        pkg = step.get("package_name") or meta.get("package_name")
        payload = AppRecorderStepPushSchema(
            action=str(step.get("action") or "tap"),
            locator=step.get("locator") if isinstance(step.get("locator"), dict) else {},
            value=step.get("value"),
            package_name=pkg,
            meta=step.get("meta") if isinstance(step.get("meta"), dict) else {"source": "capture"},
        )
        row = await cls._add_step(auth.db, session, payload)
        await auth.db.flush()
        return {
            "session_key": session_key,
            "captured": True,
            "step": cls._step_out(row),
            "step_count": session.step_count,
        }

    @classmethod
    async def update_step_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        step_id: int,
        data: AppRecorderStepUpdateSchema,
    ) -> dict:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await AppRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=5000)
        row = next((r for r in rows if r.id == step_id), None)
        if not row:
            raise CustomException(msg="步骤不存在")
        if data.action is not None:
            row.action = data.action.strip() or row.action
        if data.value is not None:
            row.value = data.value
        if data.locator is not None:
            row.locator_json = json.dumps(data.locator, ensure_ascii=False)
        if data.meta is not None:
            row.step_meta = json.dumps(data.meta, ensure_ascii=False)
        await auth.db.flush()
        return cls._step_out(row)

    @classmethod
    async def delete_step_service(cls, auth: AuthSchema, session_key: str, step_id: int) -> dict:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await AppRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=5000)
        row = next((r for r in rows if r.id == step_id), None)
        if not row:
            raise CustomException(msg="步骤不存在")
        await AppRecorderStepCRUD(auth).delete(ids=[row.id])
        remaining = [r for r in rows if r.id != step_id]
        for index, item in enumerate(remaining, start=1):
            item.step_order = index
        session.step_count = len(remaining)
        await auth.db.flush()
        return {"session_key": session_key, "deleted": step_id, "step_count": session.step_count}

    @classmethod
    async def clear_steps_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        await AppRecorderStepCRUD(auth).delete_by_session_crud(session.id)
        session.step_count = 0
        await auth.db.flush()
        return {"session_key": session_key, "cleared": True, "step_count": 0}

    @classmethod
    async def close_session_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        meta = cls._session_meta_dict(session)
        meta["recording"] = False
        session.session_meta = json.dumps(meta, ensure_ascii=False)
        if session.session_status == "active":
            session.session_status = "closed"
        await auth.db.flush()
        return cls._session_out(session)

    @classmethod
    async def delete_session_service(cls, auth: AuthSchema, session_key: str) -> bool:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        await AppRecorderSessionCRUD(auth).delete_obj_crud(ids=[session.id])
        return True

    @classmethod
    async def push_steps_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        data: AppRecorderStepBatchPushSchema,
    ) -> dict:
        session = await cls._require_active_session(auth, session_key)
        if not data.steps:
            raise CustomException(msg="请提供至少一个步骤")
        added = 0
        for item in data.steps:
            await cls._add_step(auth.db, session, item)
            added += 1
        await auth.db.flush()
        return {"session_key": session_key, "added": added, "step_count": session.step_count}

    @classmethod
    async def push_steps_public_service(
        cls,
        db: AsyncSession,
        session_key: str,
        data: AppRecorderStepBatchPushSchema,
        recorder_token: str | None,
    ) -> dict:
        session = await cls._resolve_session_by_token(db, session_key, recorder_token)
        added = 0
        for item in data.steps:
            await cls._add_step(db, session, item)
            added += 1
        await db.flush()
        return {"session_key": session_key, "added": added, "step_count": session.step_count}

    @classmethod
    async def export_flow_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = list(await AppRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=1000))
        if not rows:
            raise CustomException(msg="暂无录制步骤")
        recorder_rows = [cls._step_out(row) for row in rows]
        nodes = recorder_steps_to_flow_nodes(recorder_rows)
        flow_data = cls._default_flow_data(nodes)
        steps_json = flow_data_to_steps_json(flow_data)
        meta = cls._session_meta_dict(session)
        return {
            "session_key": session_key,
            "step_count": len(rows),
            "package_name": meta.get("package_name") or "",
            "flow_data": flow_data,
            "steps_json": steps_json,
        }

    @classmethod
    async def import_steps_service(
        cls, auth: AuthSchema, session_key: str, data: AppRecorderImportSchema
    ) -> dict:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await AppRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=1000)
        if data.import_all:
            targets = list(rows)
        else:
            id_set = set(data.step_ids)
            targets = [row for row in rows if row.id in id_set]
        if not targets:
            raise CustomException(msg="没有可导入的录制步骤")

        meta = cls._session_meta_dict(session)
        label = str(meta.get("label") or "").strip()
        case_name = (data.case_name or label or "录制用例").strip()[:128]
        case_code = (data.case_code or f"APP-REC-{uuid.uuid4().hex[:10]}").strip()[:64]
        package_name = (data.package_name or meta.get("package_name") or "").strip() or None
        platform = str(meta.get("platform") or "android").strip()

        recorder_rows = [cls._step_out(row) for row in targets]
        nodes = recorder_steps_to_flow_nodes(recorder_rows)
        flow_data = cls._default_flow_data(nodes)
        steps_json = flow_data_to_steps_json(flow_data)

        payload = AppCaseCreateSchema(
            project_id=session.project_id,
            name=case_name,
            code=case_code,
            platform=platform,
            package_name=package_name,
            steps_json=steps_json,
            flow_data=flow_data,
            case_status="draft",
        )
        obj = await AppCaseCRUD(auth).create_obj_crud(data=payload)
        if not obj:
            raise CustomException(msg="导入用例失败")
        case_out = AppCaseOutSchema.model_validate(obj).model_dump()
        return {"imported": len(targets), "case": case_out}

    @classmethod
    async def _require_active_session(cls, auth: AuthSchema, session_key: str) -> AppRecorderSessionModel:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        if session.session_status != "active":
            raise CustomException(msg="录制会话已关闭")
        if session.expires_at and session.expires_at < datetime.now():
            session.session_status = "expired"
            await auth.db.flush()
            raise CustomException(msg="录制会话已过期")
        return session

    @classmethod
    async def _resolve_session_by_token(
        cls, db: AsyncSession, session_key: str, recorder_token: str | None
    ) -> AppRecorderSessionModel:
        if not recorder_token:
            raise CustomException(msg="缺少 X-Recorder-Token", code=RET.UNAUTHORIZED.code, status_code=401)
        sql = select(AppRecorderSessionModel).where(
            AppRecorderSessionModel.session_key == session_key,
            AppRecorderSessionModel.recorder_token == recorder_token,
            AppRecorderSessionModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        session = result.scalar_one_or_none()
        if not session:
            raise CustomException(msg="录制会话无效", code=RET.NOT_FOUND.code, status_code=404)
        if session.session_status != "active":
            raise CustomException(msg="录制会话已关闭", code=RET.GONE.code, status_code=410)
        if session.expires_at and session.expires_at < datetime.now():
            session.session_status = "expired"
            await db.flush()
            raise CustomException(msg="录制会话已过期", code=RET.GONE.code, status_code=410)
        return session

    @classmethod
    async def _add_step(
        cls, db: AsyncSession, session: AppRecorderSessionModel, item: AppRecorderStepPushSchema
    ) -> AppRecorderStepModel:
        existing_sql = (
            select(AppRecorderStepModel)
            .where(
                AppRecorderStepModel.session_id == session.id,
                AppRecorderStepModel.is_deleted == False,  # noqa: E712
            )
            .order_by(AppRecorderStepModel.step_order.desc())
            .limit(1)
        )
        result = await db.execute(existing_sql)
        last = result.scalar_one_or_none()
        base_order = int(last.step_order or 0) if last else 0
        order = int(item.step_order or 0) or base_order + 1
        row = AppRecorderStepModel(
            session_id=session.id,
            step_order=order,
            action=item.action,
            locator_json=json.dumps(item.locator or {}, ensure_ascii=False),
            value=item.value,
            package_name=item.package_name,
            screenshot_url=item.screenshot_url,
            recorded_at=item.recorded_at or datetime.now(),
            step_meta=json.dumps(item.meta or {}, ensure_ascii=False),
        )
        db.add(row)
        session.step_count = int(session.step_count or 0) + 1
        return row

    @classmethod
    async def patch_session_service(
        cls, auth: AuthSchema, session_key: str, data: AppRecorderSessionPatchSchema
    ) -> dict:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        meta = cls._session_meta_dict(session)
        if data.label is not None:
            meta["label"] = data.label.strip()
        if data.package_name is not None:
            meta["package_name"] = data.package_name.strip()
        if data.device_id is not None:
            meta["device_id"] = data.device_id
        session.session_meta = json.dumps(meta, ensure_ascii=False)
        await auth.db.flush()
        return cls._session_out(session)

    @classmethod
    async def reorder_steps_service(
        cls, auth: AuthSchema, session_key: str, data: AppRecorderReorderStepsSchema
    ) -> dict:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = list(await AppRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=5000))
        by_id = {row.id: row for row in rows}
        ordered: list[AppRecorderStepModel] = []
        for sid in data.step_ids:
            row = by_id.get(sid)
            if row:
                ordered.append(row)
        for row in rows:
            if row.id not in data.step_ids:
                ordered.append(row)
        for index, row in enumerate(ordered, start=1):
            row.step_order = index
        await auth.db.flush()
        return {"session_key": session_key, "step_count": len(ordered)}

    @classmethod
    async def _resolve_device_for_session(
        cls, auth: AuthSchema, session: AppRecorderSessionModel, device_id: int | None
    ):
        meta = cls._session_meta_dict(session)
        target_id = device_id or meta.get("device_id")
        if not target_id:
            raise CustomException(msg="请先选择录制设备")
        device = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=int(target_id))
        if not device or device.project_id != session.project_id:
            raise CustomException(msg="设备不存在")
        return device, meta

    @classmethod
    async def debug_execute_step_service(
        cls,
        auth: AuthSchema,
        session_key: str,
        data: AppRecorderDebugExecuteSchema,
        db: AsyncSession,
        redis: Redis,
    ) -> dict:
        session = await AppRecorderSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await AppRecorderStepCRUD(auth).get_obj_list_by_session_crud(session.id, limit=5000)
        row = next((r for r in rows if r.id == data.step_id), None)
        if not row:
            raise CustomException(msg="步骤不存在")
        device, meta = await cls._resolve_device_for_session(auth, session, data.device_id)
        if device.platform != "android":
            raise CustomException(msg="单步调试当前仅支持 Android 设备")
        recorder_row = cls._step_out(row)
        runner = await build_step_runner_for_device(auth=auth, db=db, redis=redis, device=device)
        result = await execute_recorder_step_on_device(
            platform=device.platform,
            udid=device.udid,
            package_name=str(meta.get("package_name") or "") or None,
            recorder_row=recorder_row,
            runner=runner,
        )
        step_log = (result.get("steps") or [{}])[0] if isinstance(result.get("steps"), list) else {}
        return {
            "ok": bool(result.get("ok")),
            "step_id": data.step_id,
            "detail": step_log.get("detail") or step_log.get("error") or result.get("message"),
            "result": result,
        }

    @classmethod
    async def list_device_elements_service(
        cls,
        auth: AuthSchema,
        device_id: int,
        limit: int,
        db: AsyncSession,
        redis: Redis,
    ) -> dict:
        device = await AppDeviceCRUD(auth).get_obj_by_id_crud(id=device_id)
        if not device:
            raise CustomException(msg="设备不存在")
        if device.platform != "android":
            raise CustomException(msg="控件树当前仅支持 Android")
        safe_limit = max(1, min(int(limit), 500))
        try:
            xml = await dump_ui_tree_for_device(auth=auth, db=db, redis=redis, device=device)
        except CustomException:
            raise
        except (FileNotFoundError, OSError) as exc:
            raise CustomException(msg=f"ADB 不可用或未连接设备: {exc}") from exc
        elements = flatten_ui_tree(xml, limit=safe_limit)
        return {"device_id": device_id, "count": len(elements), "elements": elements}

    @classmethod
    async def pick_element_at_point_service(
        cls,
        auth: AuthSchema,
        device_id: int,
        x: int,
        y: int,
        db: AsyncSession,
        redis: Redis,
    ) -> dict:
        data = await cls.list_device_elements_service(auth, device_id, 500, db, redis)
        elements = data.get("elements") or []
        picked = find_element_at_point(elements, x, y)
        if not picked:
            return {"found": False, "x": x, "y": y}
        locator_type = "id"
        locator_value = picked.get("resource_id") or ""
        if not locator_value and picked.get("text"):
            locator_type = "text"
            locator_value = picked.get("text")
        elif not locator_value and picked.get("content_desc"):
            locator_type = "accessibility_id"
            locator_value = picked.get("content_desc")
        return {
            "found": True,
            "x": x,
            "y": y,
            "element": picked,
            "locator_type": locator_type,
            "locator_value": locator_value,
        }
