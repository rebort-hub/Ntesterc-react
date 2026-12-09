# -*- coding: utf-8 -*-
"""解析 Playwright codegen 输出的脚本为录制步骤。"""

from __future__ import annotations

import re
from typing import Any

_GOTO_PATTERNS = [
    re.compile(r"""page\.goto\(\s*['"]([^'"]+)['"]""", re.I),
    re.compile(r"""goto\(\s*['"]([^'"]+)['"]""", re.I),
]

_LINE_PATTERNS: list[tuple[str, re.Pattern[str]]] = [
    (
        "click",
        re.compile(
            r"""getByRole\(\s*['"]([^'"]+)['"]\s*,\s*\{[^}]*name:\s*['"]([^'"]+)['"][^}]*\}\s*\)\.(?:click|dblclick|check)\(""",
            re.I,
        ),
    ),
    (
        "fill",
        re.compile(
            r"""getByRole\(\s*['"]([^'"]+)['"]\s*,\s*\{[^}]*name:\s*['"]([^'"]+)['"][^}]*\}\s*\)\.fill\(\s*['"]([^'"]*)['"]""",
            re.I,
        ),
    ),
    (
        "click",
        re.compile(r"""getByLabel\(\s*['"]([^'"]+)['"]\s*\)\.(?:click|dblclick|check)\(""", re.I),
    ),
    (
        "fill",
        re.compile(r"""getByLabel\(\s*['"]([^'"]+)['"]\s*\)\.fill\(\s*['"]([^'"]*)['"]""", re.I),
    ),
    (
        "click",
        re.compile(r"""getByPlaceholder\(\s*['"]([^'"]+)['"]\s*\)\.(?:click|dblclick)\(""", re.I),
    ),
    (
        "fill",
        re.compile(r"""getByPlaceholder\(\s*['"]([^'"]+)['"]\s*\)\.fill\(\s*['"]([^'"]*)['"]""", re.I),
    ),
    (
        "click",
        re.compile(r"""getByText\(\s*['"]([^'"]+)['"]\s*\)\.(?:click|dblclick)\(""", re.I),
    ),
    (
        "click",
        re.compile(r"""getByTestId\(\s*['"]([^'"]+)['"]\s*\)\.(?:click|dblclick|check)\(""", re.I),
    ),
    (
        "fill",
        re.compile(r"""getByTestId\(\s*['"]([^'"]+)['"]\s*\)\.fill\(\s*['"]([^'"]*)['"]""", re.I),
    ),
    (
        "click",
        re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.(?:click|dblclick|check)\(""", re.I),
    ),
    (
        "fill",
        re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.fill\(\s*['"]([^'"]*)['"]""", re.I),
    ),
    (
        "select",
        re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.selectOption\(\s*['"]([^'"]*)['"]""", re.I),
    ),
    (
        "press",
        re.compile(r"""press\(\s*['"]([^'"]+)['"]""", re.I),
    ),
    (
        "hover",
        re.compile(r"""getByRole\(\s*['"]([^'"]+)['"]\s*,\s*\{[^}]*name:\s*['"]([^'"]+)['"][^}]*\}\s*\)\.hover\(""", re.I),
    ),
    (
        "hover",
        re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.hover\(""", re.I),
    ),
    (
        "hover",
        re.compile(r"""getByLabel\(\s*['"]([^'"]+)['"]\s*\)\.hover\(""", re.I),
    ),
    (
        "dblclick",
        re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.dblclick\(""", re.I),
    ),
    (
        "check",
        re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.check\(""", re.I),
    ),
    (
        "uncheck",
        re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.uncheck\(""", re.I),
    ),
    (
        "drag",
        re.compile(
            r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.dragTo\(\s*locator\(\s*['"]([^'"]+)['"]\s*\)\s*\)""",
            re.I,
        ),
    ),
    (
        "wait",
        re.compile(r"""waitForTimeout\(\s*(\d+)\s*\)""", re.I),
    ),
    (
        "wait",
        re.compile(r"""wait_for_timeout\(\s*(\d+)\s*\)""", re.I),
    ),
]

_PYTHON_ROLE_CLICK = re.compile(
    r"""get_by_role\(\s*['"]([^'"]+)['"]\s*,\s*name=['"]([^'"]+)['"]\s*\)\.(?:click|dblclick|check)\(""",
    re.I,
)
_PYTHON_ROLE_FILL = re.compile(
    r"""get_by_role\(\s*['"]([^'"]+)['"]\s*,\s*name=['"]([^'"]+)['"]\s*\)\.fill\(\s*['"]([^'"]*)['"]""",
    re.I,
)
_PYTHON_LABEL_FILL = re.compile(r"""get_by_label\(\s*['"]([^'"]+)['"]\s*\)\.fill\(\s*['"]([^'"]*)['"]""", re.I)
_PYTHON_LOCATOR_CLICK = re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.(?:click|dblclick)\(""", re.I)
_PYTHON_LOCATOR_FILL = re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.fill\(\s*['"]([^'"]*)['"]""", re.I)
_PYTHON_LOCATOR_HOVER = re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.hover\(""", re.I)
_PYTHON_DRAG = re.compile(
    r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.drag_to\(\s*locator\(\s*['"]([^'"]+)['"]\s*\)\s*\)""",
    re.I,
)
_PYTHON_CHECK = re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.check\(""", re.I)
_PYTHON_UNCHECK = re.compile(r"""locator\(\s*['"]([^'"]+)['"]\s*\)\.uncheck\(""", re.I)
_KEYBOARD_PRESS = re.compile(r"""keyboard\.press\(\s*['"]([^'"]+)['"]""", re.I)


def _selector_from_role(role: str, name: str) -> dict[str, Any]:
    return {"by": "role", "role": role, "name": name, "candidates": [{"by": "role", "role": role, "name": name}]}


def _selector_from_css(css: str) -> dict[str, Any]:
    if css.startswith("#") and " " not in css:
        return {"by": "id", "selector": css[1:], "candidates": [{"by": "css", "selector": css}]}
    return {"by": "css", "selector": css, "candidates": [{"by": "css", "selector": css}]}


def _selector_from_label(label: str) -> dict[str, Any]:
    return {"by": "label", "selector": label, "candidates": [{"by": "label", "selector": label}]}


def _selector_from_testid(test_id: str) -> dict[str, Any]:
    return {"by": "testid", "selector": test_id, "candidates": [{"by": "testid", "selector": test_id}]}


def _parse_line(line: str) -> dict[str, Any] | None:
    stripped = line.strip()
    if not stripped or stripped.startswith("//") or stripped.startswith("#"):
        return None

    for pattern in _GOTO_PATTERNS:
        match = pattern.search(stripped)
        if match:
            url = match.group(1)
            return {
                "action": "goto",
                "selector": {},
                "value": url,
                "page_url": url,
                "meta": {"source": "playwright_codegen", "name": f"打开 {url}"},
            }

    match = _PYTHON_ROLE_CLICK.search(stripped)
    if match:
        role, name = match.group(1), match.group(2)
        return {
            "action": "click",
            "selector": _selector_from_role(role, name),
            "value": None,
            "meta": {"source": "playwright_codegen", "name": f"点击 {name}"},
        }

    match = _PYTHON_ROLE_FILL.search(stripped)
    if match:
        role, name, value = match.group(1), match.group(2), match.group(3)
        return {
            "action": "fill",
            "selector": _selector_from_role(role, name),
            "value": value,
            "meta": {"source": "playwright_codegen", "name": f"输入 {name}"},
        }

    match = _PYTHON_LABEL_FILL.search(stripped)
    if match:
        label, value = match.group(1), match.group(2)
        return {
            "action": "fill",
            "selector": _selector_from_label(label),
            "value": value,
            "meta": {"source": "playwright_codegen", "name": f"输入 {label}"},
        }

    match = _PYTHON_LOCATOR_CLICK.search(stripped)
    if match:
        css = match.group(1)
        return {
            "action": "click",
            "selector": _selector_from_css(css),
            "value": None,
            "meta": {"source": "playwright_codegen", "name": f"点击 {css}"},
        }

    match = _PYTHON_LOCATOR_FILL.search(stripped)
    if match:
        css, value = match.group(1), match.group(2)
        return {
            "action": "fill",
            "selector": _selector_from_css(css),
            "value": value,
            "meta": {"source": "playwright_codegen", "name": f"输入 {css}"},
        }

    match = _PYTHON_LOCATOR_HOVER.search(stripped)
    if match:
        css = match.group(1)
        return {
            "action": "hover",
            "selector": _selector_from_css(css),
            "value": None,
            "meta": {"source": "playwright_codegen", "name": f"悬停 {css}"},
        }

    match = _PYTHON_DRAG.search(stripped)
    if match:
        src, dst = match.group(1), match.group(2)
        return {
            "action": "drag",
            "selector": _selector_from_css(src),
            "value": dst,
            "meta": {"source": "playwright_codegen", "name": f"拖拽 {src} → {dst}"},
        }

    match = _PYTHON_CHECK.search(stripped)
    if match:
        css = match.group(1)
        return {
            "action": "check",
            "selector": _selector_from_css(css),
            "value": "true",
            "meta": {"source": "playwright_codegen", "name": f"选中 {css}"},
        }

    match = _PYTHON_UNCHECK.search(stripped)
    if match:
        css = match.group(1)
        return {
            "action": "uncheck",
            "selector": _selector_from_css(css),
            "value": "false",
            "meta": {"source": "playwright_codegen", "name": f"取消选中 {css}"},
        }

    match = _KEYBOARD_PRESS.search(stripped)
    if match:
        key = match.group(1)
        return {
            "action": "press",
            "selector": {},
            "value": key,
            "meta": {"source": "playwright_codegen", "name": f"按键 {key}"},
        }

    for action, pattern in _LINE_PATTERNS:
        match = pattern.search(stripped)
        if not match:
            continue
        groups = match.groups()
        if action == "click" and len(groups) == 2:
            role, name = groups
            return {
                "action": "click",
                "selector": _selector_from_role(role, name),
                "value": None,
                "meta": {"source": "playwright_codegen", "name": f"点击 {name}"},
            }
        if action == "fill" and len(groups) == 3:
            role, name, value = groups
            return {
                "action": "fill",
                "selector": _selector_from_role(role, name),
                "value": value,
                "meta": {"source": "playwright_codegen", "name": f"输入 {name}"},
            }
        if action == "click" and len(groups) == 1:
            token = groups[0]
            if "getByTestId" in stripped:
                sel = _selector_from_testid(token)
            elif "getByLabel" in stripped or "get_by_label" in stripped:
                sel = _selector_from_label(token)
            else:
                sel = _selector_from_css(token) if "locator" in stripped else {"by": "text", "selector": token}
            return {
                "action": "click",
                "selector": sel,
                "value": None,
                "meta": {"source": "playwright_codegen", "name": f"点击 {token}"},
            }
        if action == "fill" and len(groups) == 2:
            token, value = groups
            sel = _selector_from_label(token) if "Label" in stripped else _selector_from_css(token)
            return {
                "action": "fill",
                "selector": sel,
                "value": value,
                "meta": {"source": "playwright_codegen", "name": f"输入 {token}"},
            }
        if action == "select" and len(groups) == 2:
            css, value = groups
            return {
                "action": "select",
                "selector": _selector_from_css(css),
                "value": value,
                "meta": {"source": "playwright_codegen", "name": f"选择 {value}"},
            }
        if action == "press" and len(groups) == 1:
            return {
                "action": "press",
                "selector": {},
                "value": groups[0],
                "meta": {"source": "playwright_codegen", "name": f"按键 {groups[0]}"},
            }
        if action == "hover" and len(groups) == 2:
            role, name = groups
            return {
                "action": "hover",
                "selector": _selector_from_role(role, name),
                "value": None,
                "meta": {"source": "playwright_codegen", "name": f"悬停 {name}"},
            }
        if action == "hover" and len(groups) == 1:
            token = groups[0]
            sel = _selector_from_label(token) if "Label" in stripped else _selector_from_css(token)
            return {
                "action": "hover",
                "selector": sel,
                "value": None,
                "meta": {"source": "playwright_codegen", "name": f"悬停 {token}"},
            }
        if action == "dblclick" and len(groups) == 1:
            css = groups[0]
            return {
                "action": "dblclick",
                "selector": _selector_from_css(css),
                "value": None,
                "meta": {"source": "playwright_codegen", "name": f"双击 {css}"},
            }
        if action == "check" and len(groups) == 1:
            css = groups[0]
            return {
                "action": "check",
                "selector": _selector_from_css(css),
                "value": "true",
                "meta": {"source": "playwright_codegen", "name": f"选中 {css}"},
            }
        if action == "uncheck" and len(groups) == 1:
            css = groups[0]
            return {
                "action": "uncheck",
                "selector": _selector_from_css(css),
                "value": "false",
                "meta": {"source": "playwright_codegen", "name": f"取消选中 {css}"},
            }
        if action == "drag" and len(groups) == 2:
            src, dst = groups
            return {
                "action": "drag",
                "selector": _selector_from_css(src),
                "value": dst,
                "meta": {"source": "playwright_codegen", "name": f"拖拽 {src} → {dst}"},
            }
        if action == "wait" and len(groups) == 1:
            ms = int(groups[0])
            seconds = str(max(1, round(ms / 1000)))
            return {
                "action": "wait",
                "selector": {},
                "value": seconds,
                "meta": {"source": "playwright_codegen", "name": f"等待 {seconds}s", "seconds": seconds},
            }

    return None


def parse_playwright_codegen_script(script: str) -> list[dict[str, Any]]:
    """将 Playwright codegen 脚本解析为录制步骤列表。"""
    if not script or not str(script).strip():
        return []
    steps: list[dict[str, Any]] = []
    order = 1
    for line in script.splitlines():
        parsed = _parse_line(line)
        if not parsed:
            continue
        parsed["step_order"] = order
        order += 1
        steps.append(parsed)
    return steps


CODEGEN_PRESETS: list[dict[str, str]] = [
    {"id": "playwright-test", "label": "Playwright Test (TypeScript)", "target": "playwright-test", "extension": "ts"},
    {"id": "python", "label": "Python", "target": "python", "extension": "py"},
    {"id": "python-pytest", "label": "Python Pytest", "target": "python-pytest", "extension": "py"},
    {"id": "javascript", "label": "JavaScript", "target": "javascript", "extension": "js"},
    {"id": "java-junit", "label": "Java JUnit", "target": "java-junit", "extension": "java"},
    {"id": "csharp-nunit", "label": "C# NUnit", "target": "csharp-nunit", "extension": "cs"},
]


def build_codegen_command(
    *,
    url: str = "",
    target: str = "playwright-test",
    output_file: str = "recorded.spec.ts",
) -> str:
    url_part = f" {url.strip()}" if url.strip() else ""
    return f"npx playwright codegen --target={target} -o {output_file}{url_part}"
