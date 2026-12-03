# @author: ntesterc
"""接口自动化项目导出：OpenAPI、Markdown、全量 JSON。"""

from __future__ import annotations

import json
from typing import Any


def export_requests_as_openapi(
    project_name: str,
    requests: list[dict[str, Any]],
    base_url: str = "https://example.com",
) -> dict[str, Any]:
    paths: dict[str, Any] = {}
    for row in requests:
        path = row.get("path") or "/"
        if not path.startswith("/"):
            path = f"/{path}"
        method = str(row.get("method") or "get").lower()
        paths.setdefault(path, {})
        body_schema: Any = {"type": "object"}
        body_content = row.get("body_content")
        if body_content:
            try:
                parsed = json.loads(body_content) if isinstance(body_content, str) else body_content
                if isinstance(parsed, dict):
                    body_schema = parsed
            except json.JSONDecodeError:
                pass
        paths[path][method] = {
            "summary": row.get("name") or path,
            "responses": {"200": {"description": "OK"}},
        }
        if method in ("post", "put", "patch") and body_content:
            paths[path][method]["requestBody"] = {
                "content": {"application/json": {"schema": body_schema}},
                "required": False,
            }
    return {
        "openapi": "3.0.0",
        "info": {"title": project_name or "API", "version": "1.0.0"},
        "servers": [{"url": base_url.rstrip("/")}],
        "paths": paths,
    }


def export_requests_markdown(project_name: str, requests: list[dict[str, Any]]) -> str:
    lines = [f"# {project_name or 'API'}", ""]
    for row in requests:
        lines.append(f"## {str(row.get('method', 'GET')).upper()} `{row.get('path', '/')}`")
        lines.append("")
        lines.append(f"- **名称**: {row.get('name', '')}")
        lines.append("")
    return "\n".join(lines)


def export_project_json(
    project: dict[str, Any],
    environments: list[dict[str, Any]],
    requests: list[dict[str, Any]],
    collections: list[dict[str, Any]],
) -> str:
    payload = {
        "project": project,
        "environments": environments,
        "requests": requests,
        "collections": collections,
        "format": "ntesterc_apitest_v1",
    }
    return json.dumps(payload, ensure_ascii=False, indent=2, default=str)
