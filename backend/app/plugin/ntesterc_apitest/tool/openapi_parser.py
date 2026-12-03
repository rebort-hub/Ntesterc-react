# @author: ntesterc
"""OpenAPI / Swagger 解析：标签目录、Apifox YAML、路径与参数规范化。"""

from __future__ import annotations

import json
import re
from typing import Any

import yaml

_HTTP_METHODS = frozenset({"get", "post", "put", "patch", "delete", "head", "options"})
_APIFOX_NOISE_HEADERS = frozenset({
    "accept",
    "accept-encoding",
    "accept-language",
    "content-type",
    "host",
    "cookie",
    "user-agent",
    "connection",
    "cache-control",
    "pragma",
    "referer",
    "origin",
})


def parse_openapi_document(text: str) -> dict[str, Any]:
    """解析 OpenAPI JSON 或 YAML 文本。"""
    raw = (text or "").strip()
    if not raw:
        raise ValueError("文档内容为空")
    if raw.startswith("{"):
        obj = json.loads(raw)
    else:
        obj = yaml.safe_load(raw)
    if not isinstance(obj, dict):
        raise ValueError("OpenAPI 文档根节点必须是对象")
    if not isinstance(obj.get("paths"), dict):
        raise ValueError("未找到 paths 节点，请确认是 OpenAPI/Swagger 文档")
    return obj


def normalize_openapi_path(path: str) -> str:
    """规范化路径（Apifox 导出可能出现 ///path）。"""
    p = (path or "").strip() or "/"
    p = re.sub(r"/+", "/", p)
    if not p.startswith("/"):
        p = f"/{p}"
    return p[:512]


def resolve_folder_segments(tags: list[Any] | None) -> list[str]:
    """
    根据 operation tags 生成目录层级。
    """
    cleaned = [str(t).strip() for t in (tags or []) if str(t).strip()]
    if not cleaned:
        return []
    slash_tags = [t for t in cleaned if "/" in t]
    if slash_tags:
        best = max(slash_tags, key=lambda t: (t.count("/"), len(t)))
        return [seg.strip() for seg in best.split("/") if seg.strip()]
    return cleaned


def _is_noise_header(name: str) -> bool:
    return name.lower() in _APIFOX_NOISE_HEADERS


def _extract_params(detail: dict[str, Any]) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    headers: list[dict[str, Any]] = []
    query_params: list[dict[str, Any]] = []
    for param in detail.get("parameters") or []:
        if not isinstance(param, dict):
            continue
        name = str(param.get("name") or "").strip()
        if not name:
            continue
        loc = str(param.get("in") or "").lower()
        example = param.get("example")
        schema = param.get("schema") if isinstance(param.get("schema"), dict) else {}
        if example is None and schema:
            example = schema.get("default")
            if example is None:
                example = schema.get("example")
        value = "" if example is None else str(example)
        row: dict[str, Any] = {"key": name, "value": value, "enabled": True}
        if loc == "header":
            if not _is_noise_header(name):
                headers.append(row)
        elif loc == "query":
            query_params.append(row)
    return headers, query_params


def _extract_body(detail: dict[str, Any]) -> tuple[str, str | None]:
    rb = detail.get("requestBody")
    if not isinstance(rb, dict):
        return "none", None
    content = rb.get("content")
    if not isinstance(content, dict) or not content:
        return "none", None

    preferred = (
        "application/json",
        "application/x-www-form-urlencoded",
        "multipart/form-data",
        "text/plain",
    )
    ordered = [c for c in preferred if c in content] + [c for c in content if c not in preferred]
    for ctype in ordered:
        entry = content.get(ctype)
        if not isinstance(entry, dict):
            continue
        example = entry.get("example")
        if example is not None:
            if isinstance(example, (dict, list)):
                return "json", json.dumps(example, ensure_ascii=False, indent=2)
            return "raw", str(example)
        schema = entry.get("schema")
        if isinstance(schema, dict) and schema.get("type") == "object" and not schema.get("properties"):
            return "json", "{}"
    return "none", None


def parse_openapi_paths(spec: dict[str, Any]) -> list[dict[str, Any]]:
    """从 OpenAPI spec 解析接口草稿（含 folder_path）。"""
    paths = spec.get("paths") if isinstance(spec.get("paths"), dict) else {}
    drafts: list[dict[str, Any]] = []
    for raw_path, methods in paths.items():
        if not isinstance(methods, dict):
            continue
        for method, detail in methods.items():
            if method.lower() not in _HTTP_METHODS:
                continue
            if not isinstance(detail, dict):
                continue
            tags = detail.get("tags") if isinstance(detail.get("tags"), list) else []
            headers, query_params = _extract_params(detail)
            body_type, body_content = _extract_body(detail)
            name = str(
                detail.get("summary")
                or detail.get("operationId")
                or f"{method.upper()} {raw_path}"
            )
            drafts.append(
                {
                    "name": name,
                    "method": method.upper(),
                    "path": normalize_openapi_path(str(raw_path)),
                    "folder_path": resolve_folder_segments(tags),
                    "headers": headers or None,
                    "query_params": query_params or None,
                    "body_type": body_type,
                    "body_content": body_content,
                    "description": detail.get("description"),
                }
            )
    return drafts


def parse_postman_items(items: list[Any], folder_path: list[str] | None = None) -> list[dict[str, Any]]:
    """Postman Collection 解析，保留目录层级到 folder_path。"""
    path_prefix = list(folder_path or [])
    drafts: list[dict[str, Any]] = []
    for item in items:
        if not isinstance(item, dict):
            continue
        if isinstance(item.get("item"), list):
            folder_name = str(item.get("name") or "folder").strip() or "folder"
            drafts.extend(parse_postman_items(item["item"], [*path_prefix, folder_name]))
            continue
        request = item.get("request")
        if not isinstance(request, dict):
            continue
        method = str(request.get("method") or "GET").upper()
        url = request.get("url")
        if isinstance(url, dict):
            segments = url.get("path") or []
            path = "/".join(str(x) for x in segments)
            path = f"/{path}" if path and not path.startswith("/") else (path or "/")
        else:
            path = str(url or "/")
        name = str(item.get("name") or f"{method} {path}")
        drafts.append(
            {
                "name": name,
                "method": method,
                "path": normalize_openapi_path(path),
                "folder_path": path_prefix,
            }
        )
    return drafts
