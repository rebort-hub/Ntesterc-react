# @author: ntesterc

"""AI 工作台草稿 — 编排产物同步到面板。"""

from __future__ import annotations

import os
import uuid
from pathlib import Path
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..test_case.crud import ApiAutoTestCaseCRUD
from ..test_case.schema import ApiAutoTestCaseCreateSchema
from ..folder.crud import ApiAutoFolderCRUD
from .workspace_draft.crud import ApiAutoAiWorkspaceDraftCRUD
from .workspace_draft.schema import (
    ApiAutoAiWorkspaceDraftCreateSchema,
    ApiAutoAiWorkspaceDraftUpdateSchema,
)


def _draft_out(row: Any) -> dict[str, Any]:
    return {
        "id": row.id,
        "project_id": row.project_id,
        "draft_type": row.draft_type,
        "source": row.source,
        "title": row.title,
        "batch_key": row.batch_key,
        "draft_status": row.draft_status,
        "session_id": row.session_id,
        "total_cases": (row.content or {}).get("total_cases") or len((row.content or {}).get("test_cases") or []),
        "output_file": (row.content or {}).get("output_file"),
        "created_time": str(row.created_time) if row.created_time else "",
    }


class ApiAutoAiWorkspaceDraftService:
    @classmethod
    async def save_cases_draft(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        engine_result: dict[str, Any],
        source: str = "orchestration",
        session_id: int | None = None,
        title: str | None = None,
        request_id: int | None = None,
    ) -> int | None:
        if engine_result.get("error"):
            return None
        cases = engine_result.get("test_cases") or []
        if not cases:
            return None
        spec_title = str(engine_result.get("spec_title") or "API 测试用例")
        batch_key = uuid.uuid4().hex[:12]
        content = {
            **engine_result,
            "request_id": request_id,
        }
        row = await ApiAutoAiWorkspaceDraftCRUD(auth).create_obj_crud(
            data=ApiAutoAiWorkspaceDraftCreateSchema(
                project_id=project_id,
                draft_type="cases",
                source=source,
                title=title or f"{spec_title} · {len(cases)} 条用例",
                batch_key=batch_key,
                content=content,
                session_id=session_id,
                draft_status="pending",
            )
        )
        return int(row.id) if row else None

    @classmethod
    async def save_pytest_draft(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        engine_result: dict[str, Any],
        source: str = "orchestration",
        session_id: int | None = None,
        title: str | None = None,
    ) -> int | None:
        if engine_result.get("error"):
            return None
        output_file = str(engine_result.get("output_file") or "")
        script_content = str(engine_result.get("script_content") or "")
        if output_file:
            path = Path(output_file)
            if not path.is_absolute():
                path = (Path.cwd() / path).resolve()
            output_file = str(path)
            if not script_content and path.is_file():
                script_content = path.read_text(encoding="utf-8")
        if not script_content and not output_file:
            return None
        batch_key = uuid.uuid4().hex[:12]
        content = {**engine_result, "script_content": script_content}
        total = int(engine_result.get("total_cases") or 0)
        row = await ApiAutoAiWorkspaceDraftCRUD(auth).create_obj_crud(
            data=ApiAutoAiWorkspaceDraftCreateSchema(
                project_id=project_id,
                draft_type="pytest",
                source=source,
                title=title or f"pytest 脚本 · {total} 条用例",
                batch_key=batch_key,
                content=content,
                session_id=session_id,
                draft_status="pending",
            )
        )
        return int(row.id) if row else None

    @classmethod
    async def _has_pending_pytest_file(cls, auth: AuthSchema, project_id: int, output_file: str) -> bool:
        target = str(Path(output_file).resolve())
        rows = await cls.list_drafts(
            auth,
            project_id,
            draft_type="pytest",
            draft_status="pending",
            limit=50,
        )
        for row in rows:
            existing = str(row.get("output_file") or "")
            if existing and str(Path(existing).resolve()) == target:
                return True
        return False

    @classmethod
    async def sync_pytest_from_run(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        test_path: str = "",
        cwd: str = "",
        session_id: int | None = None,
    ) -> int | None:
        """测试执行后，将项目目录中的 pytest 脚本同步到工作台草稿。"""
        candidates: list[Path] = []
        base = Path(cwd).resolve() if cwd else None
        if test_path:
            path = Path(test_path)
            if not path.is_absolute() and base:
                path = base / path
            if path.is_file() and path.suffix == ".py":
                candidates.append(path.resolve())
        if not candidates and base and base.is_dir():
            py_files = [p for p in base.rglob("test_*.py") if p.is_file()]
            py_files.sort(key=lambda p: p.stat().st_mtime, reverse=True)
            candidates = py_files[:1]
        if not candidates:
            return None
        target = candidates[0]
        if await cls._has_pending_pytest_file(auth, project_id, str(target)):
            return None
        return await cls.save_pytest_draft(
            auth,
            project_id=project_id,
            engine_result={
                "output_file": str(target),
                "total_cases": 0,
                "groups": [],
                "message": "从测试执行目录同步",
            },
            source="orchestration",
            session_id=session_id,
            title=f"pytest 脚本 · {target.name}",
        )

    @classmethod
    async def list_drafts(
        cls,
        auth: AuthSchema,
        project_id: int,
        *,
        draft_type: str | None = None,
        source: str | None = None,
        draft_status: str = "pending",
        limit: int = 20,
    ) -> list[dict[str, Any]]:
        search: dict[str, tuple[str, Any]] = {
            "project_id": (QueueEnum.eq.value, project_id),
            "draft_status": (QueueEnum.eq.value, draft_status),
        }
        if draft_type:
            search["draft_type"] = (QueueEnum.eq.value, draft_type)
        if source:
            search["source"] = (QueueEnum.eq.value, source)
        rows = await ApiAutoAiWorkspaceDraftCRUD(auth).get_obj_list_crud(
            search=search,
            order_by=[{"id": "desc"}],
            limit=limit,
        )
        return [_draft_out(r) for r in rows]

    @classmethod
    async def get_draft(cls, auth: AuthSchema, draft_id: int) -> dict[str, Any]:
        row = await ApiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
        if not row:
            raise CustomException(msg="草稿不存在")
        return {
            **_draft_out(row),
            "content": row.content or {},
        }

    @classmethod
    async def get_draft_cases(
        cls,
        auth: AuthSchema,
        draft_id: int,
        *,
        normalize_fn: Any,
    ) -> dict[str, Any]:
        row = await ApiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
        if not row or row.draft_type != "cases":
            raise CustomException(msg="用例草稿不存在")
        content = row.content if isinstance(row.content, dict) else {}
        request_id = content.get("request_id")
        raw_cases = content.get("test_cases") or []
        cases = [normalize_fn(item, request_id=request_id) for item in raw_cases]
        return {
            "draft_id": row.id,
            "title": row.title,
            "source": row.source,
            "cases": cases,
            "total": len(cases),
        }

    @classmethod
    async def get_pytest_preview(cls, auth: AuthSchema, draft_id: int) -> dict[str, Any]:
        row = await ApiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
        if not row or row.draft_type != "pytest":
            raise CustomException(msg="pytest 草稿不存在")
        content = row.content if isinstance(row.content, dict) else {}
        script_content = str(content.get("script_content") or "")
        output_file = str(content.get("output_file") or "")
        if not script_content and output_file and os.path.isfile(output_file):
            script_content = Path(output_file).read_text(encoding="utf-8")
        return {
            "draft_id": row.id,
            "title": row.title,
            "source": row.source,
            "draft_status": row.draft_status,
            "output_file": output_file,
            "total_cases": content.get("total_cases") or 0,
            "groups": content.get("groups") or [],
            "script_content": script_content,
        }

    @classmethod
    async def dismiss_draft(cls, auth: AuthSchema, draft_id: int) -> None:
        row = await ApiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
        if not row:
            raise CustomException(msg="草稿不存在")
        await ApiAutoAiWorkspaceDraftCRUD(auth).update_obj_crud(
            id=draft_id,
            data=ApiAutoAiWorkspaceDraftUpdateSchema(draft_status="dismissed"),
        )

    @classmethod
    async def mark_adopted(cls, auth: AuthSchema, draft_id: int) -> None:
        row = await ApiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
        if not row:
            return
        await ApiAutoAiWorkspaceDraftCRUD(auth).update_obj_crud(
            id=draft_id,
            data=ApiAutoAiWorkspaceDraftUpdateSchema(draft_status="adopted"),
        )

    @classmethod
    async def adopt_pytest(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        draft_id: int,
        folder_id: int | None = None,
        name: str | None = None,
        mark_active: bool = False,
    ) -> dict[str, Any]:
        preview = await cls.get_pytest_preview(auth, draft_id)
        if int(preview.get("draft_id") or 0) <= 0:
            raise CustomException(msg="pytest 草稿无效")
        row = await ApiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
        if not row or int(row.project_id) != project_id:
            raise CustomException(msg="pytest 草稿不存在")
        if folder_id is not None:
            folder = await ApiAutoFolderCRUD(auth).get_obj_by_id_crud(id=folder_id)
            if not folder or int(folder.project_id) != project_id:
                raise CustomException(msg="目录不存在")
        script = preview.get("script_content") or ""
        if not script.strip():
            raise CustomException(msg="脚本内容为空")
        case_name = name or preview.get("title") or "AI pytest 用例"
        case_config = {
            "execMode": "python",
            "pythonScript": script,
            "pytest_output_file": preview.get("output_file") or "",
            "execResult": "pending",
            "ai_generated": True,
            "ai_source": {"draft_id": draft_id, "type": "pytest"},
        }
        payload = ApiAutoTestCaseCreateSchema(
            project_id=project_id,
            folder_id=folder_id,
            name=str(case_name)[:256],
            code=f"AI-PY-{uuid.uuid4().hex[:10]}",
            api_path="/",
            method="GET",
            priority="P2",
            case_status="active" if mark_active else "draft",
            remark=f"pytest 脚本 · {preview.get('total_cases') or 0} 条",
            case_config=case_config,
        )
        created = await ApiAutoTestCaseCRUD(auth).create_obj_crud(data=payload)
        if not created:
            raise CustomException(msg="采纳 pytest 用例失败")
        await cls.mark_adopted(auth, draft_id)
        return {"case_id": int(created.id), "draft_id": draft_id}
