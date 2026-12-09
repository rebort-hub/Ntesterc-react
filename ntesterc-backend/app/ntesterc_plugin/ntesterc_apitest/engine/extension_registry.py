# @author: ntesterc
"""扩展动作注册与执行（纯引擎层，无 HTTP 路由）。"""

from __future__ import annotations

import json
from typing import Any

import httpx

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..extension_action.crud import ApiAutoExtensionActionCRUD
from ..run_log.case_script import execute_python_case_script


async def run_extension_action(
    auth: AuthSchema,
    *,
    project_id: int,
    name: str,
    ctx: dict[str, Any],
    args: list[str] | None = None,
) -> dict[str, Any]:
    row = await ApiAutoExtensionActionCRUD(auth).get_by_name(project_id, name.strip())
    if not row or row.action_status != "active":
        raise CustomException(msg=f"扩展动作不存在或未启用: {name}")
    if row.action_type == "python":
        local_ctx = dict(ctx)
        local_ctx["args"] = list(args or [])
        return await execute_python_case_script(row.script or "pass", local_ctx)
    if row.action_type == "http_template":
        return await _run_http_template(row.config or {}, ctx, args)
    raise CustomException(msg=f"不支持的扩展类型: {row.action_type}")


async def _run_http_template(
    config: dict[str, Any], ctx: dict[str, Any], args: list[str] | None
) -> dict[str, Any]:
    method = str(config.get("method") or "GET").upper()
    url = str(config.get("url") or "")
    if not url:
        raise CustomException(msg="http_template 缺少 url")
    variables = ctx.get("variables") if isinstance(ctx.get("variables"), dict) else {}
    for key, value in variables.items():
        url = url.replace(f"{{{{{key}}}}}", str(value))
    headers = config.get("headers") if isinstance(config.get("headers"), dict) else {}
    body = config.get("body")
    async with httpx.AsyncClient(timeout=30.0, verify=False) as client:
        resp = await client.request(method, url, headers=headers, content=json.dumps(body) if body else None)
    return {
        "passed": resp.status_code < 400,
        "message": f"HTTP {resp.status_code}",
        "variables": {},
        "logs": [resp.text[:500]],
        "status_code": resp.status_code,
    }
