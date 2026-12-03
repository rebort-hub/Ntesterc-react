# -*- coding: utf-8 -*-
# @author: ntesterc

"""Playwright spec / pytest-playwright 脚本执行引擎。"""

from __future__ import annotations

import os
import shutil
import subprocess
import sys
from datetime import datetime
from pathlib import Path
from typing import Any

PLAYWRIGHT_TIMEOUT = int(os.getenv("UI_PLAYWRIGHT_TIMEOUT", "600"))


def resolve_ui_test_dir(project_id: int, local_path: str | None = None) -> Path:
    if local_path and str(local_path).strip():
        return Path(local_path).expanduser().resolve()
    env_dir = os.getenv("UI_TEST_DIR")
    if env_dir:
        base = Path(env_dir).resolve()
    else:
        base = (Path.cwd() / "workspace" / "ui_test_suites").resolve()
    target = (base / f"project_{project_id}").resolve()
    target.mkdir(parents=True, exist_ok=True)
    (target / "tests").mkdir(parents=True, exist_ok=True)
    (target / "reports").mkdir(parents=True, exist_ok=True)
    return target


def _is_python_spec(path: Path) -> bool:
    return path.suffix.lower() == ".py"


def _is_js_spec(path: Path) -> bool:
    return path.suffix.lower() in {".js", ".ts", ".mjs"}


def ensure_playwright_project(base_dir: Path) -> None:
    tests_dir = base_dir / "tests"
    tests_dir.mkdir(parents=True, exist_ok=True)
    config_py = base_dir / "conftest.py"
    if not config_py.exists():
        config_py.write_text(
            'import os\n\nimport pytest\n\n\n@pytest.fixture(scope="session")\ndef browser_context_args():\n'
            '    return {"viewport": {"width": 1440, "height": 900}}\n\n\n'
            "@pytest.fixture(scope=\"session\")\ndef base_url():\n"
            '    return os.getenv("BASE_URL", "http://localhost:3000")\n',
            encoding="utf-8",
        )
    req_file = base_dir / "requirements-playwright.txt"
    if not req_file.exists():
        req_file.write_text("pytest\npytest-playwright\nplaywright\n", encoding="utf-8")


def write_spec_file(
    base_dir: Path,
    *,
    filename: str,
    content: str,
) -> Path:
    ensure_playwright_project(base_dir)
    safe_name = (filename or "test_ai_generated.py").strip().replace("\\", "/").split("/")[-1]
    if not safe_name:
        safe_name = "test_ai_generated.py"
    if _is_js_spec(Path(safe_name)) and not safe_name.endswith(".spec.js"):
        if not safe_name.endswith((".js", ".ts", ".mjs")):
            safe_name = f"{safe_name}.spec.js"
    elif _is_python_spec(Path(safe_name)) and not safe_name.startswith("test_"):
        stem = Path(safe_name).stem
        safe_name = f"test_{stem}.py" if not stem.startswith("test_") else safe_name
    elif not _is_python_spec(Path(safe_name)) and not _is_js_spec(Path(safe_name)):
        safe_name = f"test_{Path(safe_name).stem or 'ai_generated'}.py"

    target_dir = base_dir / ("tests" if _is_python_spec(Path(safe_name)) else ".")
    target_dir.mkdir(parents=True, exist_ok=True)
    target = (target_dir / safe_name).resolve()
    target.write_text(content, encoding="utf-8")
    return target


def run_playwright_spec(
    spec_path: Path,
    *,
    base_url: str = "",
    headed: bool = False,
    timeout: int = PLAYWRIGHT_TIMEOUT,
) -> dict[str, Any]:
    spec_path = spec_path.resolve()
    if not spec_path.is_file():
        return {"passed": False, "error": f"脚本不存在: {spec_path}"}

    env = os.environ.copy()
    if base_url:
        env["BASE_URL"] = base_url

    cwd = spec_path.parent
    project_root = cwd
    if cwd.name == "tests":
        project_root = cwd.parent

    if _is_python_spec(spec_path):
        ensure_playwright_project(project_root)
        cmd = [
            sys.executable,
            "-m",
            "pytest",
            str(spec_path),
            "-v",
            "--tb=short",
            "--color=no",
        ]
        if headed:
            cmd.append("--headed")
        runner = "pytest"
    elif _is_js_spec(spec_path):
        npx = shutil.which("npx")
        if not npx:
            return {"passed": False, "error": "未找到 npx，请安装 Node.js 后执行 Playwright 脚本"}
        cmd = [npx, "playwright", "test", str(spec_path), "--reporter=line"]
        if headed:
            cmd.append("--headed")
        runner = "playwright"
        cwd = project_root
    else:
        return {"passed": False, "error": f"不支持的脚本类型: {spec_path.suffix}"}

    try:
        result = subprocess.run(
            cmd,
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=timeout,
            cwd=str(cwd),
            env=env,
        )
        return {
            "runner": runner,
            "command": " ".join(cmd),
            "stdout": (result.stdout or "")[:8000],
            "stderr": (result.stderr or "")[:4000],
            "exit_code": result.returncode,
            "passed": result.returncode == 0,
            "spec_path": str(spec_path),
            "timestamp": datetime.now().isoformat(timespec="seconds"),
        }
    except subprocess.TimeoutExpired:
        return {"passed": False, "error": f"执行超时（{timeout}s）", "runner": runner}
    except FileNotFoundError as exc:
        return {
            "passed": False,
            "error": f"执行环境缺失: {exc}. Python 脚本需安装 pytest-playwright",
            "runner": runner,
        }
