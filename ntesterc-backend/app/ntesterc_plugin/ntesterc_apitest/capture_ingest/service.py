# @author: ntesterc

from __future__ import annotations

import json
import uuid
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import urlparse

from fastapi import Header
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..folder.crud import ApiAutoFolderCRUD
from ..project.crud import ApiAutoProjectCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..request.schema import ApiAutoRequestCreateSchema, ApiAutoRequestOutSchema
from .crud import ApiAutoCaptureEntryCRUD, ApiAutoCaptureSessionCRUD
from .model import ApiAutoCaptureEntryModel, ApiAutoCaptureSessionModel
from .schema import (
    ApiAutoCaptureEntryBatchPushSchema,
    ApiAutoCaptureEntryPushSchema,
    ApiAutoCaptureImportSchema,
    ApiAutoCaptureSessionCreateSchema,
    ApiAutoCaptureSessionOutSchema,
    ApiAutoCaptureSessionQueryParam,
)


class ApiAutoCaptureIngestService:
    """Chrome 插件流量录制服务"""

    @staticmethod
    def _session_out(obj: Any) -> dict:
        return ApiAutoCaptureSessionOutSchema.model_validate(obj).model_dump()

    @staticmethod
    def _entry_out(obj: Any) -> dict:
        return {
            "id": obj.id,
            "session_id": obj.session_id,
            "method": obj.method,
            "url": obj.url,
            "path": obj.path,
            "status_code": obj.status_code,
            "request_headers": json.loads(obj.request_headers) if obj.request_headers else {},
            "response_headers": json.loads(obj.response_headers) if obj.response_headers else {},
            "request_body": obj.request_body,
            "response_body": obj.response_body,
            "duration_ms": obj.duration_ms,
            "captured_at": obj.captured_at,
        }

    @classmethod
    async def create_session_service(cls, auth: AuthSchema, data: ApiAutoCaptureSessionCreateSchema) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=data.project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        session_key = uuid.uuid4().hex
        capture_token = uuid.uuid4().hex
        expires_at = datetime.now() + timedelta(minutes=data.ttl_minutes)
        row = ApiAutoCaptureSessionModel(
            project_id=data.project_id,
            session_key=session_key,
            capture_token=capture_token,
            session_status="active",
            expires_at=expires_at,
            entry_count=0,
            session_meta=json.dumps({"label": data.label or ""}, ensure_ascii=False),
        )
        auth.db.add(row)
        await auth.db.flush()
        return cls._session_out(row)

    @classmethod
    async def list_sessions_service(
        cls, auth: AuthSchema, search: ApiAutoCaptureSessionQueryParam | None = None
    ) -> list[dict]:
        rows = await ApiAutoCaptureSessionCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"id": "desc"}],
        )
        return [cls._session_out(row) for row in rows]

    @classmethod
    async def list_entries_service(cls, auth: AuthSchema, session_key: str) -> list[dict]:
        session = await ApiAutoCaptureSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        rows = await ApiAutoCaptureEntryCRUD(auth).get_obj_list_by_session_crud(session.id)
        return [cls._entry_out(row) for row in rows]

    @classmethod
    async def close_session_service(cls, auth: AuthSchema, session_key: str) -> dict:
        session = await ApiAutoCaptureSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        session.session_status = "closed"
        await auth.db.flush()
        return cls._session_out(session)

    @classmethod
    async def _resolve_session_by_token(
        cls, db: AsyncSession, session_key: str, capture_token: str | None
    ) -> ApiAutoCaptureSessionModel:
        if not capture_token:
            raise CustomException(msg="缺少 X-Capture-Token")
        sql = select(ApiAutoCaptureSessionModel).where(
            ApiAutoCaptureSessionModel.session_key == session_key,
            ApiAutoCaptureSessionModel.capture_token == capture_token,
            ApiAutoCaptureSessionModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        session = result.scalar_one_or_none()
        if not session:
            raise CustomException(msg="录制会话无效")
        if session.session_status != "active":
            raise CustomException(msg="录制会话已关闭")
        if session.expires_at and session.expires_at < datetime.now():
            session.session_status = "expired"
            await db.flush()
            raise CustomException(msg="录制会话已过期")
        return session

    @classmethod
    async def push_entries_public_service(
        cls,
        db: AsyncSession,
        session_key: str,
        data: ApiAutoCaptureEntryBatchPushSchema,
        capture_token: str | None,
    ) -> dict:
        session = await cls._resolve_session_by_token(db, session_key, capture_token)
        added = 0
        for item in data.entries:
            await cls._add_entry(db, session, item)
            added += 1
        session.entry_count = int(session.entry_count or 0) + added
        await db.flush()
        return {"session_key": session_key, "added": added, "entry_count": session.entry_count}

    @classmethod
    async def _add_entry(
        cls, db: AsyncSession, session: ApiAutoCaptureSessionModel, item: ApiAutoCaptureEntryPushSchema
    ) -> None:
        parsed = urlparse(item.url)
        path = parsed.path or "/"
        if parsed.query:
            path = f"{path}?{parsed.query}"
        row = ApiAutoCaptureEntryModel(
            session_id=session.id,
            method=item.method,
            url=item.url,
            path=path,
            status_code=item.status_code,
            request_headers=json.dumps(item.request_headers or {}, ensure_ascii=False),
            response_headers=json.dumps(item.response_headers or {}, ensure_ascii=False),
            request_body=item.request_body,
            response_body=item.response_body,
            duration_ms=item.duration_ms,
            captured_at=item.captured_at or datetime.now(),
        )
        db.add(row)

    @classmethod
    async def import_entries_service(
        cls, auth: AuthSchema, session_key: str, data: ApiAutoCaptureImportSchema
    ) -> dict:
        session = await ApiAutoCaptureSessionCRUD(auth).get_by_session_key_crud(session_key)
        if not session:
            raise CustomException(msg="录制会话不存在")
        if data.folder_id is not None:
            folder = await ApiAutoFolderCRUD(auth).get_obj_by_id_crud(id=data.folder_id)
            if not folder or folder.project_id != session.project_id:
                raise CustomException(msg="目录不存在或不属于当前项目")
        rows = await ApiAutoCaptureEntryCRUD(auth).get_obj_list_by_session_crud(session.id, limit=1000)
        if data.import_all:
            targets = list(rows)
        else:
            id_set = set(data.entry_ids)
            targets = [row for row in rows if row.id in id_set]
        if not targets:
            raise CustomException(msg="没有可导入的录制条目")
        created: list[dict] = []
        for row in targets:
            parsed = urlparse(row.url)
            path_only = parsed.path or "/"
            headers = []
            try:
                hdrs = json.loads(row.request_headers) if row.request_headers else {}
                if isinstance(hdrs, dict):
                    headers = [{"key": k, "value": str(v), "enabled": True} for k, v in hdrs.items()]
            except json.JSONDecodeError:
                headers = []
            body_type = "none"
            body_content = None
            if row.request_body and row.request_body.strip():
                body_type = "json"
                body_content = row.request_body
            payload = ApiAutoRequestCreateSchema(
                project_id=session.project_id,
                folder_id=data.folder_id,
                name=f"{row.method} {path_only}".strip()[:256],
                protocol="http",
                method=row.method,
                path=path_only,
                headers=headers,
                query_params=[],
                body_type=body_type,
                body_content=body_content,
            )
            code = f"CAP-{uuid.uuid4().hex[:10]}"
            create_data = payload.model_copy(update={"code": code})
            obj = await ApiAutoRequestCRUD(auth).create_obj_crud(data=create_data)
            if obj:
                created.append(ApiAutoRequestOutSchema.model_validate(obj).model_dump())
        return {"imported": len(created), "requests": created[:50]}
