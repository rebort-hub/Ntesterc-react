# @author: ntesterc
"""HTTP 请求执行器（接口自动化运行时）。"""

from __future__ import annotations

import json
import time
from typing import Any
from urllib.parse import urlencode, urlparse, urlunparse

import httpx

from ..engine.template import expand_mapping as _expand_mapping
from ..engine.template import expand_template, normalize_variable_rows


def merge_base_and_path(base_url: str, path: str) -> str:
    path = (path or "/").strip()
    if path.startswith("http://") or path.startswith("https://"):
        return path
    base = (base_url or "").strip().rstrip("/")
    segment = path if path.startswith("/") else f"/{path}"
    return f"{base}{segment}" if base else segment


def rows_to_mapping(
    rows: list | dict | None,
    variables: dict[str, str],
    texts: dict[str, str] | None = None,
) -> dict[str, str]:
    return _expand_mapping(rows, variables, texts)


# 兼容旧引用
normalize_variables = normalize_variable_rows


def apply_auth_headers(
    headers: dict[str, str],
    auth_type: str | None,
    auth_config: dict[str, Any] | None,
) -> dict[str, str]:
    if not auth_type or auth_type == "none" or not auth_config:
        return headers
    result = dict(headers)
    auth_type = auth_type.lower()
    if auth_type == "bearer":
        token = auth_config.get("token") or auth_config.get("access_token")
        if token:
            result["Authorization"] = f"Bearer {token}"
    elif auth_type == "basic":
        import base64

        username = str(auth_config.get("username", ""))
        password = str(auth_config.get("password", ""))
        token = base64.b64encode(f"{username}:{password}".encode()).decode()
        result["Authorization"] = f"Basic {token}"
    elif auth_type == "apikey":
        key_name = str(auth_config.get("key_name") or auth_config.get("name") or "X-API-Key")
        key_value = str(auth_config.get("key_value") or auth_config.get("value") or "")
        location = str(auth_config.get("in") or auth_config.get("location") or "header").lower()
        if location == "header" and key_value:
            result[key_name] = key_value
    return result


def build_request_body(body_type: str, body_content: str | None) -> tuple[str | bytes | None, str | None]:
    body_type = (body_type or "none").lower()
    if body_type in {"none", ""}:
        return None, None
    content = body_content or ""
    if body_type in {"json", "graphql", "raw"}:
        return content, "application/json"
    if body_type in {"urlencoded", "x-www-form-urlencoded"}:
        try:
            data = json.loads(content) if content.strip().startswith("{") else None
            if isinstance(data, dict):
                return urlencode({k: str(v) for k, v in data.items()}), "application/x-www-form-urlencoded"
        except json.JSONDecodeError:
            pass
        return content, "application/x-www-form-urlencoded"
    return content, None


def append_query(url: str, query: dict[str, str]) -> str:
    if not query:
        return url
    parsed = urlparse(url)
    existing = parsed.query
    extra = urlencode(query)
    merged = f"{existing}&{extra}" if existing else extra
    return urlunparse(parsed._replace(query=merged))


async def execute_http_request(
    *,
    method: str,
    base_url: str,
    path: str,
    headers: list | dict | None = None,
    query_params: list | dict | None = None,
    body_type: str = "none",
    body_content: str | None = None,
    timeout_sec: int = 30,
    verify_ssl: bool = True,
    follow_redirects: bool = True,
    variables: dict[str, str] | None = None,
    auth_type: str | None = None,
    auth_config: dict[str, Any] | None = None,
    base_url_override: str | None = None,
    combo_texts: dict[str, str] | None = None,
) -> dict[str, Any]:
    vars_map = variables or {}
    effective_base = expand_template((base_url_override or base_url or "").strip(), vars_map, combo_texts)
    url = merge_base_and_path(effective_base, expand_template(path or "/", vars_map, combo_texts))
    header_map = rows_to_mapping(headers, vars_map, combo_texts)
    query_map = rows_to_mapping(query_params, vars_map, combo_texts)
    header_map = apply_auth_headers(header_map, auth_type, auth_config)
    url = append_query(url, query_map)
    body, content_type = build_request_body(
        body_type, expand_template(body_content or "", vars_map, combo_texts)
    )
    if content_type and "Content-Type" not in header_map:
        header_map["Content-Type"] = content_type

    started = time.perf_counter()
    assert_errors: list[str] = []
    try:
        async with httpx.AsyncClient(verify=verify_ssl, follow_redirects=follow_redirects) as client:
            response = await client.request(
                method=(method or "GET").upper(),
                url=url,
                headers=header_map,
                content=body,
                timeout=timeout_sec,
            )
        duration_ms = int((time.perf_counter() - started) * 1000)
        text = response.text
        try:
            body_json = response.json()
        except Exception:
            body_json = None
        if response.status_code >= 400:
            assert_errors.append(f"HTTP状态码异常: {response.status_code}")
        return {
            "request_url": url,
            "request_method": (method or "GET").upper(),
            "status_code": response.status_code,
            "response_headers": dict(response.headers),
            "response_body": body_json if body_json is not None else text,
            "response_text": text,
            "duration_ms": duration_ms,
            "assert_errors": assert_errors,
            "passed": len(assert_errors) == 0,
        }
    except Exception as exc:
        duration_ms = int((time.perf_counter() - started) * 1000)
        return {
            "request_url": url,
            "request_method": (method or "GET").upper(),
            "status_code": None,
            "response_headers": {},
            "response_body": None,
            "response_text": "",
            "duration_ms": duration_ms,
            "assert_errors": [str(exc)],
            "passed": False,
            "error": str(exc),
        }
