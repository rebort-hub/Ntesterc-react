# @author: ntesterc
"""用例 Keyword / Python 执行模式"""

from __future__ import annotations

import asyncio
import json
import re
from typing import Any, Awaitable, Callable


def _safe_builtins() -> dict[str, Any]:
    return {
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
        "print": print,
    }


async def execute_python_case_script(script: str, ctx: dict[str, Any]) -> dict[str, Any]:
    """执行 Python 用例脚本，脚本可读写 ctx 并设置 passed / message。"""
    local_ctx: dict[str, Any] = dict(ctx)
    local_ctx.setdefault("passed", True)
    local_ctx.setdefault("message", "")
    exec(script or "pass", {"__builtins__": _safe_builtins()}, local_ctx)  # noqa: S102
    return {
        "passed": bool(local_ctx.get("passed", True)),
        "message": str(local_ctx.get("message") or ""),
        "variables": local_ctx.get("variables") if isinstance(local_ctx.get("variables"), dict) else {},
        "logs": local_ctx.get("logs") if isinstance(local_ctx.get("logs"), list) else [],
    }


async def execute_keyword_case_script(
    script: str,
    ctx: dict[str, Any],
    *,
    http_runner: Callable[[], Awaitable[dict[str, Any]]] | None = None,
    auth: Any | None = None,
    project_id: int | None = None,
) -> dict[str, Any]:
    """解析关键字脚本并顺序执行。

    支持指令（每行一条，# 开头为注释）：
    - log / sleep / set / http / assert_status / assert_contains
    - run_extension <name> [args...]
    - query_db <profile_id> <sql>
    - exec_redis <profile_id> <command...>
    """
    variables = dict(ctx.get("variables") or {})
    logs: list[str] = []
    last_http: dict[str, Any] | None = None
    passed = True
    message = ""

    async def _run_line(line: str) -> None:
        nonlocal passed, message, last_http
        if not passed:
            return
        parts = line.split()
        cmd = parts[0].lower()
        if cmd == "log":
            logs.append(" ".join(parts[1:]))
        elif cmd == "sleep":
            ms = int(parts[1]) if len(parts) > 1 else 0
            if ms > 0:
                await asyncio.sleep(ms / 1000)
        elif cmd == "set":
            if len(parts) >= 3:
                variables[parts[1]] = " ".join(parts[2:])
        elif cmd == "http":
            if not http_runner:
                passed = False
                message = "关键字 http 需要 HTTP 执行器"
                return
            last_http = await http_runner()
            if not last_http.get("passed"):
                passed = False
                message = "HTTP 步骤未通过"
        elif cmd == "assert_status":
            expected = int(parts[1]) if len(parts) > 1 else 200
            sc = int((last_http or {}).get("status_code") or 0)
            if sc != expected:
                passed = False
                message = f"期望状态码 {expected}，实际 {sc}"
        elif cmd == "assert_contains":
            needle = " ".join(parts[1:])
            text = str((last_http or {}).get("response_text") or "")
            if needle and needle not in text:
                passed = False
                message = f"响应不包含: {needle}"
        elif cmd == "run_extension":
            if not auth or project_id is None:
                passed = False
                message = "run_extension 需要运行时上下文"
                return
            from ..engine.extension_registry import run_extension_action

            name = parts[1] if len(parts) > 1 else ""
            ext_args = parts[2:]
            ext_result = await run_extension_action(
                auth,
                project_id=project_id,
                name=name,
                ctx={"variables": variables, "logs": logs},
                args=ext_args,
            )
            if isinstance(ext_result.get("variables"), dict):
                variables.update(ext_result["variables"])
            if ext_result.get("logs"):
                logs.extend(ext_result["logs"])
            if not ext_result.get("passed", True):
                passed = False
                message = str(ext_result.get("message") or "扩展动作失败")
        elif cmd == "query_db":
            if not auth or project_id is None or len(parts) < 3:
                passed = False
                message = "query_db 用法: query_db <profile_id> <sql>"
                return
            from ..engine.service_connector import query_db

            profile_id = int(parts[1])
            sql = " ".join(parts[2:])
            db_result = await query_db(auth, project_id=project_id, profile_id=profile_id, sql=sql, fetch="one")
            row = db_result.get("row")
            if isinstance(row, dict):
                for k, v in row.items():
                    variables[str(k)] = v
            logs.append(f"query_db ok: {json.dumps(row, ensure_ascii=False)[:200]}")
        elif cmd == "exec_redis":
            if not auth or project_id is None or len(parts) < 3:
                passed = False
                message = "exec_redis 用法: exec_redis <profile_id> <command...>"
                return
            from ..engine.service_connector import exec_redis

            profile_id = int(parts[1])
            command = " ".join(parts[2:])
            redis_result = await exec_redis(auth, project_id=project_id, profile_id=profile_id, command=command)
            variables["_redis_last"] = str(redis_result.get("result"))
            logs.append(f"exec_redis: {redis_result.get('result')}")
        else:
            passed = False
            message = f"未知关键字: {cmd}"

    for raw in (script or "").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        line = re.sub(r"\s+", " ", line)
        await _run_line(line)

    return {
        "passed": passed,
        "message": message,
        "variables": variables,
        "logs": logs,
        "last_http": last_http,
    }
