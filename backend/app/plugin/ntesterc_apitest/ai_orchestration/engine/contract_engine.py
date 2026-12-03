# @author: ntesterc

"""Schemathesis 契约测试与 JSON Schema 验证引擎。"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any


def validate_api_contract(
    openapi_spec: str,
    base_url: str = "",
    endpoint: str = "",
    method: str = "",
) -> dict[str, Any]:
    schemathesis_bin: str | None = None
    candidate = Path(sys.executable).with_name(
        "schemathesis.exe" if sys.platform == "win32" else "schemathesis"
    )
    if candidate.exists():
        schemathesis_bin = str(candidate)
    else:
        schemathesis_bin = shutil.which("schemathesis")

    if not schemathesis_bin:
        return {"error": "schemathesis not found. Install: pip install schemathesis", "passed": False}

    cmd = [
        schemathesis_bin,
        "run",
        openapi_spec,
        "--no-color",
        "--phases",
        "examples,coverage,fuzzing",
        "--workers",
        "2",
        "--max-examples",
        "5",
        "--request-timeout",
        "30",
    ]
    if base_url:
        cmd.extend(["--url", base_url])
    if endpoint:
        cmd.extend(["--include-path", endpoint])
    if method:
        cmd.extend(["--include-method", method.upper()])

    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=300,
            env={**os.environ, "PYTHONIOENCODING": "utf-8"},
        )
        return {
            "passed": result.returncode == 0,
            "output": (result.stdout or "")[:4000],
            "stderr": (result.stderr or "")[:2000],
            "exit_code": result.returncode,
        }
    except subprocess.TimeoutExpired:
        return {"error": "Contract validation timed out", "passed": False}
    except FileNotFoundError:
        return {"error": "schemathesis not found. Install: pip install schemathesis", "passed": False}


def validate_json_schema(response_json: str, json_schema: str) -> dict[str, Any]:
    try:
        from jsonschema import ValidationError, validate

        response = json.loads(response_json)
        schema = json.loads(json_schema)
        try:
            validate(instance=response, schema=schema)
            return {"valid": True, "message": "Schema validation passed"}
        except ValidationError as exc:
            return {
                "valid": False,
                "message": f"Schema validation failed: {exc.message}",
                "path": list(exc.path),
            }
    except json.JSONDecodeError as exc:
        return {"valid": False, "message": f"JSON parse error: {exc}"}
    except ImportError:
        return {"valid": False, "message": "jsonschema not installed. Install: pip install jsonschema"}
