# @author: ntesterc

"""CodeGraph CLI 引擎 — 代码变更影响分析。"""

from __future__ import annotations

import json
import os
import subprocess
from typing import Any

CODEGRAPH_PATH = os.getenv("CODEGRAPH_PATH", "codegraph")
DEFAULT_PROJECT = os.getenv("CODEGRAPH_DEFAULT_PROJECT", os.getcwd())


def run_codegraph(subcommand: str, args: list[str] | None = None, cwd: str | None = None) -> dict[str, Any]:
    """Run a codegraph CLI command and return parsed JSON."""
    cmd = [CODEGRAPH_PATH, subcommand, "--json"]
    if args:
        cmd.extend(args)
    effective_cwd = cwd or DEFAULT_PROJECT
    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=60,
            cwd=effective_cwd,
        )
        output = (result.stdout or "").strip()
        if result.returncode != 0:
            return {"error": (result.stderr or output or "Unknown error"), "exit_code": result.returncode}
        if not output:
            return {"error": f"Empty output from codegraph {subcommand}"}
        try:
            return json.loads(output)
        except json.JSONDecodeError:
            return {"raw": output[:3000]}
    except subprocess.TimeoutExpired:
        return {"error": "Command timed out after 60s"}
    except FileNotFoundError:
        return {"error": "codegraph not found. Install: npm install -g codegraph"}


def codegraph_affected(project_path: str = "", base_branch: str = "main", cwd: str | None = None) -> dict[str, Any]:
    args = [f"--base={base_branch}"]
    if project_path:
        args.extend(["--project", project_path])
    return run_codegraph("affected", args, cwd=cwd or project_path or None)


def codegraph_explore(query: str, project_path: str = "", cwd: str | None = None) -> dict[str, Any]:
    args = [query]
    if project_path:
        args.extend(["--project", project_path])
    return run_codegraph("explore", args, cwd=cwd or project_path or None)


def codegraph_search(
    symbol: str,
    project_path: str = "",
    callers: bool = True,
    callees: bool = True,
    cwd: str | None = None,
) -> dict[str, Any]:
    args = [symbol]
    if callers:
        args.append("--callers")
    if callees:
        args.append("--callees")
    if project_path:
        args.extend(["--project", project_path])
    return run_codegraph("search", args, cwd=cwd or project_path or None)


def codegraph_callers(symbol: str, project_path: str = "", limit: int = 20, cwd: str | None = None) -> dict[str, Any]:
    args = [symbol, f"--limit={limit}"]
    if project_path:
        args.extend(["--project", project_path])
    return run_codegraph("callers", args, cwd=cwd or project_path or None)
