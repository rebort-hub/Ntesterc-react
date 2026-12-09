# @author: ntesterc
"""单接口完整执行管线：脚本 → 请求 → 提取 → 断言。"""

from __future__ import annotations

from typing import Any

from ..protocol.runners import execute_protocol_request
from ..run_log.http_executor import apply_auth_headers, rows_to_mapping
from .assertion import apply_assertions
from .context import ExecutionContext
from .extractor import apply_extracts
from .hook_runner import run_hook_script
from .template import expand_mapping, expand_template


def _merge_request_headers(headers: list | None, extra: dict[str, Any] | None, ctx: ExecutionContext) -> list:
    rows = list(headers or [])
    if not isinstance(extra, dict):
        return rows
    cookie_rows = extra.get("cookies")
    if not isinstance(cookie_rows, list):
        return rows
    cookie_parts: list[str] = []
    for row in cookie_rows:
        if not isinstance(row, dict) or row.get("enabled") is False:
            continue
        key = str(row.get("key") or "").strip()
        if not key:
            continue
        value = ctx.expand(str(row.get("value") or ""))
        cookie_parts.append(f"{key}={value}")
    if not cookie_parts:
        return rows
    cookie_val = "; ".join(cookie_parts)
    filtered = [
        r
        for r in rows
        if not (isinstance(r, dict) and str(r.get("key") or "").lower() == "cookie")
    ]
    return [*filtered, {"key": "Cookie", "value": cookie_val}]


async def run_request_pipeline(
    *,
    request_obj: Any,
    ctx: ExecutionContext,
    env_row: Any | None,
    auth_type: str | None,
    auth_config: dict[str, Any] | None,
    runtime_overrides: dict[str, Any] | None = None,
    skip_default_http_assert: bool = False,
) -> dict[str, Any]:
    """执行单个 Request 定义并更新上下文。"""
    if runtime_overrides:
        ctx.merge_runtime_overrides(runtime_overrides)

    extra_config = getattr(request_obj, "extra_config", None)
    extra_dict = extra_config if isinstance(extra_config, dict) else None

    await run_hook_script(getattr(request_obj, "pre_script", None), ctx, phase="pre", response=None)

    headers = _merge_request_headers(request_obj.headers, extra_dict, ctx)
    header_map = expand_mapping(headers, ctx.variables, ctx.combo_texts)
    query_map = expand_mapping(request_obj.query_params, ctx.variables, ctx.combo_texts)
    header_map = apply_auth_headers(header_map, auth_type, auth_config)

    timeout_sec = getattr(request_obj, "timeout_sec", 30) or 30
    if extra_dict and extra_dict.get("read_timeout_sec"):
        try:
            timeout_sec = max(1, int(extra_dict.get("read_timeout_sec")))
        except (TypeError, ValueError):
            pass

    path = ctx.expand(getattr(request_obj, "path", "") or "/")
    body_content = getattr(request_obj, "body_content", None)
    if body_content:
        body_content = ctx.expand(str(body_content))

    result = await execute_protocol_request(
        protocol=getattr(request_obj, "protocol", None) or "http",
        method=request_obj.method,
        base_url=env_row.base_url if env_row else "",
        path=path,
        headers=header_map,
        query_params=query_map,
        body_type=request_obj.body_type,
        body_content=body_content,
        timeout_sec=timeout_sec,
        verify_ssl=env_row.verify_ssl if env_row else True,
        follow_redirects=getattr(request_obj, "follow_redirects", True),
        variables=ctx.variables,
        auth_type=None,
        auth_config=None,
        base_url_override=ctx.expand(str(request_obj.base_url_override or "")) or None,
        extra_config=extra_config,
    )

    ctx.last_response = result

    await run_hook_script(getattr(request_obj, "post_script", None), ctx, phase="post", response=result)

    extracted = apply_extracts(getattr(request_obj, "extracts", None), result)
    ctx.merge_extracts(extracted)

    assert_errors = list(result.get("assert_errors") or [])
    if skip_default_http_assert:
        assert_errors = [e for e in assert_errors if not e.startswith("HTTP状态码异常")]
    custom_errors = apply_assertions(getattr(request_obj, "asserts", None), result, ctx)
    assert_errors.extend(custom_errors)

    result = {
        **result,
        "assert_errors": assert_errors,
        "passed": len(assert_errors) == 0 and not result.get("error"),
        "extracted_variables": dict(ctx.extracts),
        "runtime_variables": dict(ctx.variables),
        "hook_logs": list(ctx.logs),
    }
    ctx.last_response = result
    return result
