# @author: ntesterc

"""pytest / HTTP 执行引擎。"""

from __future__ import annotations

import json
import os
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

PYTEST_TIMEOUT = int(os.getenv("PYTEST_TIMEOUT", "300"))


def resolve_test_dir(project_id: int | None = None, override: str | None = None) -> Path:
    """Resolve pytest working directory for a project."""
    if override:
        return Path(override).resolve()
    env_dir = os.getenv("API_TEST_DIR")
    if env_dir:
        base = Path(env_dir).resolve()
    else:
        base = (Path.cwd() / "workspace" / "api_test_suites").resolve()
    if project_id:
        return (base / f"project_{project_id}").resolve()
    return base


def run_pytest(args: list[str], timeout: int = PYTEST_TIMEOUT, cwd: str | Path | None = None) -> dict[str, Any]:
    cmd = [
        sys.executable,
        "-m",
        "pytest",
        "-v",
        "--tb=short",
        "--no-header",
        "--color=no",
        *args,
    ]
    effective_cwd = Path(cwd or ".")
    effective_cwd.mkdir(parents=True, exist_ok=True)
    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            cwd=str(effective_cwd),
        )
        return {
            "stdout": result.stdout[:5000],
            "stderr": result.stderr[:2000],
            "exit_code": result.returncode,
            "passed": result.returncode == 0,
        }
    except subprocess.TimeoutExpired:
        return {"error": f"Test execution timed out after {timeout}s", "passed": False}
    except FileNotFoundError:
        return {"error": "pytest not found. Install: pip install pytest", "passed": False}


def run_api_tests(
    test_path: str = "",
    marker: str = "",
    parallel: int = 1,
    html_report: bool = False,
    project_id: int | None = None,
    test_dir: str | None = None,
) -> dict[str, Any]:
    args: list[str] = []
    if test_path:
        args.append(test_path)
    if marker:
        args.extend(["-m", marker])
    if parallel > 1:
        args.extend(["-n", str(parallel)])
    if html_report:
        report_path = f"reports/api_test_{datetime.now().strftime('%Y%m%d_%H%M%S')}.html"
        args.extend(["--html", report_path, "--self-contained-html"])

    cwd = resolve_test_dir(project_id, test_dir)
    result = run_pytest(args, cwd=cwd)
    result["test_path"] = test_path or "all"
    result["marker"] = marker or "all"
    result["timestamp"] = datetime.now().isoformat()
    result["cwd"] = str(cwd)
    return result


def run_single_test(
    test_name: str,
    test_file: str = "",
    project_id: int | None = None,
    test_dir: str | None = None,
) -> dict[str, Any]:
    args = ["-k", test_name]
    if test_file:
        args.append(test_file)
    cwd = resolve_test_dir(project_id, test_dir)
    result = run_pytest(args, cwd=cwd)
    result["test_name"] = test_name
    result["cwd"] = str(cwd)
    return result


def run_api_request(
    method: str,
    url: str,
    headers: str = "",
    body: str = "",
    timeout: int = 30,
) -> dict[str, Any]:
    import httpx

    try:
        headers_dict = json.loads(headers) if headers else {}
    except json.JSONDecodeError as exc:
        return {"error": f"Headers must be valid JSON: {exc}", "passed": False}

    method = method.upper()
    request_kwargs: dict[str, Any] = {"timeout": timeout, "headers": headers_dict}

    if body:
        try:
            request_kwargs["json"] = json.loads(body)
        except json.JSONDecodeError:
            request_kwargs["content"] = body.encode("utf-8")
            if "Content-Type" not in {k.lower(): k for k in headers_dict}:
                headers_dict["Content-Type"] = "application/json"

    try:
        with httpx.Client(follow_redirects=True) as client:
            resp = client.request(method, url, **request_kwargs)
        content_type = resp.headers.get("Content-Type", "")
        try:
            if "application/json" in content_type:
                response_body = resp.json()
                response_body_str = json.dumps(response_body, ensure_ascii=False)
            else:
                response_body_str = resp.text
        except Exception:
            response_body_str = resp.text

        return {
            "status_code": resp.status_code,
            "headers": dict(resp.headers),
            "body": response_body_str[:4000],
            "elapsed_ms": int(resp.elapsed.total_seconds() * 1000),
            "url": str(resp.url),
        }
    except httpx.TimeoutException:
        return {"error": f"Request timed out after {timeout}s", "url": url, "passed": False}
    except httpx.HTTPError as exc:
        return {"error": f"Request failed: {exc}", "url": url, "passed": False}
