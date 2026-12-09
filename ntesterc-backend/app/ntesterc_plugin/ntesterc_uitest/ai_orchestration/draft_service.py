# @author: ntesterc

"""UI AI 工作台草稿服务。"""

from __future__ import annotations

import uuid
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .workspace_draft.crud import UiAutoAiWorkspaceDraftCRUD
from .workspace_draft.schema import UiAutoAiWorkspaceDraftCreateSchema, UiAutoAiWorkspaceDraftUpdateSchema


def _draft_out(row: Any) -> dict[str, Any]:
    content = row.content or {}
    return {
        "id": row.id,
        "project_id": row.project_id,
        "draft_type": row.draft_type,
        "source": row.source,
        "title": row.title,
        "batch_key": row.batch_key,
        "draft_status": row.draft_status,
        "session_id": row.session_id,
        "preview": content.get("preview") or content.get("summary") or "",
        "created_time": str(row.created_time) if row.created_time else "",
    }


class UiAutoAiWorkspaceDraftService:
    @classmethod
    async def list_drafts(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        draft_type: str | None = None,
        draft_status: str = "pending",
        limit: int = 20,
    ) -> dict[str, Any]:
        search: dict[str, Any] = {
            "project_id": ("eq", project_id),
            "draft_status": ("eq", draft_status),
        }
        if draft_type:
            search["draft_type"] = ("eq", draft_type)
        rows = await UiAutoAiWorkspaceDraftCRUD(auth).get_obj_list_crud(
            search=search,
            order_by=[{"id": "desc"}],
        )
        items = [_draft_out(row) for row in rows[: max(1, min(limit, 100))]]
        return {"items": items, "total": len(items)}

    @classmethod
    async def get_draft_detail(cls, auth: AuthSchema, draft_id: int) -> dict[str, Any]:
        row = await UiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
        if not row:
            raise CustomException(msg="草稿不存在")
        return {
            **_draft_out(row),
            "content": row.content or {},
        }

    @classmethod
    async def _maybe_persist_spec_script(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        draft_type: str,
        title: str,
        content: dict[str, Any],
        draft_id: int | None = None,
    ) -> dict[str, Any]:
        if draft_type != "spec":
            return content
        script = str(content.get("script_content") or content.get("script") or "").strip()
        if not script:
            return content
        from .playwright_spec_service import UiAutoAiPlaywrightSpecService

        file_info = await UiAutoAiPlaywrightSpecService.persist_spec_script(
            auth,
            project_id=project_id,
            script_content=script,
            title=title,
            draft_id=draft_id,
        )
        merged = dict(content)
        merged["output_file"] = file_info["relative_path"]
        merged["absolute_path"] = file_info["absolute_path"]
        merged["test_dir"] = file_info["test_dir"]
        return merged

    @classmethod
    async def save_draft(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        draft_type: str,
        title: str,
        content: dict[str, Any],
        source: str = "orchestration",
        session_id: int | None = None,
    ) -> int | None:
        row = await UiAutoAiWorkspaceDraftCRUD(auth).create_obj_crud(
            data=UiAutoAiWorkspaceDraftCreateSchema(
                project_id=project_id,
                draft_type=draft_type,
                source=source,
                title=title,
                batch_key=uuid.uuid4().hex[:12],
                content=content,
                session_id=session_id,
                draft_status="pending",
            )
        )
        if not row:
            return None
        draft_id = int(row.id)
        if draft_type == "spec":
            merged = await cls._maybe_persist_spec_script(
                auth,
                project_id=project_id,
                draft_type=draft_type,
                title=title,
                content=content,
                draft_id=draft_id,
            )
            if merged != content:
                await UiAutoAiWorkspaceDraftCRUD(auth).update_obj_crud(
                    id=draft_id,
                    data=UiAutoAiWorkspaceDraftUpdateSchema(
                        project_id=row.project_id,
                        draft_type=row.draft_type,
                        source=row.source,
                        title=row.title,
                        batch_key=row.batch_key,
                        content=merged,
                        session_id=row.session_id,
                        draft_status=row.draft_status,
                    ),
                )
        return draft_id

    @classmethod
    async def dismiss_draft(cls, auth: AuthSchema, draft_id: int) -> None:
        row = await UiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
        if not row:
            raise CustomException(msg="草稿不存在")
        await UiAutoAiWorkspaceDraftCRUD(auth).update_obj_crud(
            id=draft_id,
            data=UiAutoAiWorkspaceDraftUpdateSchema(
                project_id=row.project_id,
                draft_type=row.draft_type,
                source=row.source,
                title=row.title,
                batch_key=row.batch_key,
                content=row.content or {},
                session_id=row.session_id,
                draft_status="dismissed",
            ),
        )
