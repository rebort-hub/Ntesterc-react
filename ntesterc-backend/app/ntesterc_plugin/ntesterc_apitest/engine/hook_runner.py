# @author: ntesterc
"""接口前置/后置脚本执行。"""

from __future__ import annotations

import asyncio
import json
import re
from typing import Any

from .context import ExecutionContext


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


async def _run_python_hook(script: str, ctx: ExecutionContext, response: dict[str, Any] | None) -> dict[str, Any]:
    local_ctx: dict[str, Any] = ctx.to_hook_ctx(response)
    local_ctx.setdefault("passed", True)
    local_ctx.setdefault("message", "")
    exec(script or "pass", {"__builtins__": _safe_builtins()}, local_ctx)  # noqa: S102
    return {
        "variables": local_ctx.get("variables") if isinstance(local_ctx.get("variables"), dict) else {},
        "extracts": local_ctx.get("extracts") if isinstance(local_ctx.get("extracts"), dict) else {},
        "logs": local_ctx.get("logs") if isinstance(local_ctx.get("logs"), list) else [],
        "message": str(local_ctx.get("message") or ""),
    }


async def _run_keyword_hook(script: str, ctx: ExecutionContext, response: dict[str, Any] | None) -> dict[str, Any]:
    variables = dict(ctx.variables)
    extracts = dict(ctx.extracts)
    logs: list[str] = []
    resp = response or {}

    async def _run_line(line: str) -> None:
        parts = line.split()
        if not parts:
            return
        cmd = parts[0].lower()
        if cmd == "log":
            logs.append(" ".join(parts[1:]))
        elif cmd in {"assign", "set"}:
            if len(parts) >= 3:
                variables[parts[1]] = " ".join(parts[2:])
        elif cmd == "extract_set" and len(parts) >= 3:
            extracts[parts[1]] = " ".join(parts[2:])
        elif cmd == "sleep":
            ms = int(parts[1]) if len(parts) > 1 else 0
            if ms > 0:
                await asyncio.sleep(ms / 1000)
        elif cmd == "assert_status":
            expected = int(parts[1]) if len(parts) > 1 else 200
            actual = int(resp.get("status_code") or 0)
            if actual != expected:
                logs.append(f"assert_status failed: expected {expected}, actual {actual}")
        elif cmd == "assert_contains":
            needle = " ".join(parts[1:])
            text = str(resp.get("response_text") or "")
            if needle and needle not in text:
                logs.append(f"assert_contains failed: {needle}")

    for raw in (script or "").splitlines():
        line = raw.strip()
        if not line or line.startswith("#"):
            continue
        line = re.sub(r"\s+", " ", line)
        await _run_line(line)

    return {"variables": variables, "extracts": extracts, "logs": logs, "message": ""}


def _detect_hook_mode(script: str) -> str:
    text = (script or "").strip()
    if not text:
        return "empty"
    first = text.splitlines()[0].strip().lower()
    if first in {"# keyword", "#keyword", "// keyword"}:
        return "keyword"
    if first in {"# python", "#python", "// python"}:
        return "python"
    if any(line.strip().startswith(("assign ", "set ", "log ", "sleep ")) for line in text.splitlines() if line.strip() and not line.strip().startswith("#")):
        return "keyword"
    return "python"


async def run_hook_script(
    script: str | None,
    ctx: ExecutionContext,
    *,
    phase: str,
    response: dict[str, Any] | None = None,
) -> None:
    if not script or not str(script).strip():
        return
    mode = _detect_hook_mode(str(script))
    lines = str(script).splitlines()
    if mode == "python" and lines and lines[0].strip().lower().startswith("#"):
        script_body = "\n".join(lines[1:])
    elif mode == "keyword" and lines and lines[0].strip().lower().startswith("#"):
        script_body = "\n".join(lines[1:])
    else:
        script_body = str(script)
    if mode == "keyword":
        result = await _run_keyword_hook(script_body, ctx, response)
    else:
        result = await _run_python_hook(script_body, ctx, response)
    ctx.apply_hook_result(result)
    if result.get("message"):
        ctx.logs.append(f"[{phase}] {result['message']}")
