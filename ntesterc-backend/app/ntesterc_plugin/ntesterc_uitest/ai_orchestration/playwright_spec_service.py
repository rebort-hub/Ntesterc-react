# -*- coding: utf-8 -*-
# @author: ntesterc

"""AI 生成的 Playwright / pytest 脚本工作区。"""

from __future__ import annotations

import re
from datetime import datetime
from pathlib import Path
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..engine.playwright_spec_engine import (
    resolve_ui_test_dir,
    run_playwright_spec,
    write_spec_file,
)
from ..project.crud import UiProjectCRUD


def _file_entry(path: Path, base: Path) -> dict[str, Any]:
    stat = path.stat()
    rel = path.relative_to(base).as_posix()
    return {
        "name": path.name,
        "relative_path": rel,
        "size": stat.st_size,
        "modified_time": datetime.fromtimestamp(stat.st_mtime).isoformat(timespec="seconds"),
        "language": "python" if path.suffix.lower() == ".py" else "javascript",
    }


def _resolve_safe_file(base: Path, relative_path: str) -> Path:
    rel = (relative_path or "").strip().replace("\\", "/").lstrip("/")
    if not rel or ".." in rel.split("/"):
        raise CustomException(msg="非法文件路径")
    target = (base / rel).resolve()
    try:
        target.relative_to(base.resolve())
    except ValueError as exc:
        raise CustomException(msg="文件路径超出项目测试目录") from exc
    if not target.is_file():
        raise CustomException(msg="文件不存在")
    return target


def _slug_filename(title: str, draft_id: int | None = None) -> str:
    stem = re.sub(r"[^\w\-]+", "_", (title or "ai_generated").strip())[:48].strip("_")
    if not stem:
        stem = "ai_generated"
    suffix = f"_{draft_id}" if draft_id else ""
    return f"test_{stem}{suffix}.py"


class UiAutoAiPlaywrightSpecService:
    @classmethod
    async def _project_base(cls, auth: AuthSchema, project_id: int) -> Path:
        project = await UiProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="UI 项目不存在")
        return resolve_ui_test_dir(project_id, getattr(project, "local_path", None))

    @classmethod
    async def persist_spec_script(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        script_content: str,
        title: str = "",
        draft_id: int | None = None,
        filename: str | None = None,
    ) -> dict[str, Any]:
        if not (script_content or "").strip():
            raise CustomException(msg="脚本内容为空")
        base = await cls._project_base(auth, project_id)
        target = write_spec_file(
            base,
            filename=filename or _slug_filename(title, draft_id),
            content=script_content,
        )
        return {
            "project_id": project_id,
            "relative_path": target.relative_to(base).as_posix(),
            "absolute_path": str(target),
            "test_dir": str(base),
        }

    @classmethod
    async def list_artifacts(cls, auth: AuthSchema, project_id: int) -> dict[str, Any]:
        base = await cls._project_base(auth, project_id)
        scripts: list[dict[str, Any]] = []
        patterns = ("tests/test_*.py", "tests/*.py", "*.spec.js", "*.spec.ts", "tests/*.spec.js")
        seen: set[str] = set()
        for pattern in patterns:
            for path in base.glob(pattern):
                if not path.is_file():
                    continue
                rel = path.relative_to(base).as_posix()
                if rel in seen:
                    continue
                seen.add(rel)
                scripts.append(_file_entry(path, base))
        scripts.sort(key=lambda item: item["modified_time"], reverse=True)

        reports: list[dict[str, Any]] = []
        reports_dir = base / "reports"
        if reports_dir.is_dir():
            for path in reports_dir.glob("*"):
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
        base = await cls._project_base(auth, project_id)
        target = _resolve_safe_file(base, relative_path)
        content = target.read_text(encoding="utf-8", errors="replace")
        return {
            "project_id": project_id,
            "relative_path": target.relative_to(base).as_posix(),
            "absolute_path": str(target),
            "name": target.name,
            "size": target.stat().st_size,
            "modified_time": datetime.fromtimestamp(target.stat().st_mtime).isoformat(timespec="seconds"),
            "content": content,
            "is_report": target.suffix.lower() in {".html", ".json"},
        }

    @classmethod
    async def run_spec(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        relative_path: str,
        headed: bool = False,
    ) -> dict[str, Any]:
        base = await cls._project_base(auth, project_id)
        target = _resolve_safe_file(base, relative_path)
        project = await UiProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        base_url = str(getattr(project, "base_url", None) or "")
        result = run_playwright_spec(target, base_url=base_url, headed=headed)
        result["project_id"] = project_id
        result["relative_path"] = target.relative_to(base).as_posix()
        return result
