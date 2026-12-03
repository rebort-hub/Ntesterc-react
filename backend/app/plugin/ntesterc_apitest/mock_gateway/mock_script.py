# @author: ntesterc
"""Mock Python 动态响应（受限沙箱，对齐 Soso Mock 高级模式）。"""

from __future__ import annotations

import json
from typing import Any


def execute_mock_python_script(
    script: str,
    *,
    method: str,
    path: str,
    headers: dict[str, str],
    query: dict[str, str],
    body_text: str,
) -> dict[str, Any]:
    """执行 Mock Python 脚本，脚本可读写 status_code / response_headers / response_body。"""
    ctx: dict[str, Any] = {
        "method": method,
        "path": path,
        "headers": dict(headers),
        "query": dict(query),
        "body": body_text,
        "status_code": 200,
        "response_headers": {},
        "response_body": "",
        "json": json,
    }
    safe_builtins = {
        "str": str,
        "int": int,
        "float": float,
        "bool": bool,
        "len": len,
        "list": list,
        "dict": dict,
        "json": json,
        "min": min,
        "max": max,
        "sum": sum,
        "any": any,
        "all": all,
    }
    exec(script or "", {"__builtins__": safe_builtins}, ctx)  # noqa: S102
    headers_out = ctx.get("response_headers") or {}
    if not isinstance(headers_out, dict):
        headers_out = {}
    body_out = ctx.get("response_body")
    if body_out is None:
        body_out = ""
    elif not isinstance(body_out, str):
        body_out = json.dumps(body_out, ensure_ascii=False)
    return {
        "status_code": int(ctx.get("status_code") or 200),
        "response_headers": {str(k): str(v) for k, v in headers_out.items()},
        "response_body": body_out,
    }
