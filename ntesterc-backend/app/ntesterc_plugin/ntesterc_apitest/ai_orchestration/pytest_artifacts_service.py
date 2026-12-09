# @author: ntesterc

"""pytest 脚本与报告"""

from __future__ import annotations

import uuid
from datetime import datetime
from pathlib import Path
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..folder.crud import ApiAutoFolderCRUD
from ..test_case.crud import ApiAutoTestCaseCRUD
from ..test_case.schema import ApiAutoTestCaseCreateSchema
from .engine.pytest_engine import resolve_test_dir


def _project_test_dir(project_id: int) -> Path:
    base = resolve_test_dir(project_id)
    base.mkdir(parents=True, exist_ok=True)
    return base


def _resolve_safe_file(project_id: int, relative_path: str) -> Path:
    rel = (relative_path or "").strip().replace("\\", "/").lstrip("/")
    if not rel or ".." in rel.split("/"):
        raise CustomException(msg="非法文件路径")
    base = _project_test_dir(project_id).resolve()
    target = (base / rel).resolve()
    try:
        target.relative_to(base)
    except ValueError as exc:
        raise CustomException(msg="文件路径超出项目测试目录") from exc
    if not target.is_file():
        raise CustomException(msg="文件不存在")
    return target


def _file_entry(path: Path, base: Path) -> dict[str, Any]:
    stat = path.stat()
    rel = path.relative_to(base).as_posix()
    return {
        "name": path.name,
        "relative_path": rel,
        "size": stat.st_size,
        "modified_time": datetime.fromtimestamp(stat.st_mtime).isoformat(timespec="seconds"),
    }


class ApiAutoAiPytestArtifactsService:
    @classmethod
    async def list_artifacts(cls, auth: AuthSchema, project_id: int) -> dict[str, Any]:
        from .workspace_service import ApiAutoAiWorkspaceService

        await ApiAutoAiWorkspaceService._ensure_project(auth, project_id)
        base = _project_test_dir(project_id)

        scripts: list[dict[str, Any]] = []
        for path in base.glob("*.py"):
            if path.is_file() and path.name.startswith("test_"):
                scripts.append(_file_entry(path, base))
        scripts.sort(key=lambda item: item["modified_time"], reverse=True)

        reports: list[dict[str, Any]] = []
        reports_dir = base / "reports"
        if reports_dir.is_dir():
            for path in reports_dir.glob("*.html"):
                if path.is_file():
                    reports.append(_file_entry(path, base))
            reports.sort(key=lambda item: item["modified_time"], reverse=True)

        return {
            "project_id": project_id,
            "test_dir": str(base),
            "scripts": scripts,
            "reports": reports,
        }

    @classmethod
    async def preview_file(
        cls,
        auth: AuthSchema,
        project_id: int,
        relative_path: str,
    ) -> dict[str, Any]:
        from .workspace_service import ApiAutoAiWorkspaceService

        await ApiAutoAiWorkspaceService._ensure_project(auth, project_id)
        target = _resolve_safe_file(project_id, relative_path)
        content = target.read_text(encoding="utf-8", errors="replace")
        base = _project_test_dir(project_id)
        stat = target.stat()
        return {
            "project_id": project_id,
            "relative_path": target.relative_to(base).as_posix(),
            "absolute_path": str(target),
            "name": target.name,
            "size": stat.st_size,
            "modified_time": datetime.fromtimestamp(stat.st_mtime).isoformat(timespec="seconds"),
            "content": content,
            "is_report": target.suffix.lower() == ".html",
        }

    @classmethod
    async def adopt_script(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        relative_path: str,
        folder_id: int | None = None,
        name: str | None = None,
        mark_active: bool = False,
    ) -> dict[str, Any]:
        from .workspace_service import ApiAutoAiWorkspaceService

        await ApiAutoAiWorkspaceService._ensure_project(auth, project_id)
        target = _resolve_safe_file(project_id, relative_path)
        if target.suffix.lower() != ".py":
            raise CustomException(msg="仅支持采纳 pytest 脚本文件（.py）")

        if folder_id is not None:
            folder = await ApiAutoFolderCRUD(auth).get_obj_by_id_crud(id=folder_id)
            if not folder or int(folder.project_id) != project_id:
                raise CustomException(msg="目录不存在")

        script = target.read_text(encoding="utf-8", errors="replace")
        if not script.strip():
            raise CustomException(msg="脚本内容为空")

        case_name = name or target.stem.replace("_", " ")
        case_config = {
            "execMode": "python",
            "pythonScript": script,
            "pytest_output_file": str(target),
            "execResult": "pending",
            "ai_generated": True,
            "ai_source": {"type": "pytest_file", "relative_path": target.relative_to(_project_test_dir(project_id)).as_posix()},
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
            remark=f"pytest 脚本 · {target.name}",
            case_config=case_config,
        )
        created = await ApiAutoTestCaseCRUD(auth).create_obj_crud(data=payload)
        if not created:
            raise CustomException(msg="采纳 pytest 用例失败")
        return {
            "case_id": int(created.id),
            "relative_path": target.relative_to(_project_test_dir(project_id)).as_posix(),
            "absolute_path": str(target),
        }
