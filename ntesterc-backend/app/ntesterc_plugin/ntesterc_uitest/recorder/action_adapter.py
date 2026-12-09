# -*- coding: utf-8 -*-
"""录制会话步骤结构。"""

from __future__ import annotations

from typing import Any


def _locator_from_raw(raw: dict[str, Any]) -> dict[str, Any]:
    by = str(raw.get("by") or "").lower()
    selector = str(raw.get("selector") or "")
    role_name = str(raw.get("role_name") or "")
    candidates = raw.get("candidates")
    if not isinstance(candidates, list):
        candidates = []

    if by == "role" and role_name:
        primary = {"by": "role", "role": selector, "name": role_name}
        return {"by": "role", "role": selector, "name": role_name, "candidates": [primary, *candidates]}
    if by == "label":
        return {"by": "label", "selector": selector, "candidates": candidates or [{"by": "label", "selector": selector}]}
    if by == "testid":
        return {"by": "testid", "selector": selector, "candidates": candidates or [{"by": "testid", "selector": selector}]}
    if by == "id":
        return {"by": "id", "selector": selector, "candidates": candidates or [{"by": "id", "selector": selector}]}
    if by == "text":
        return {"by": "text", "selector": selector, "candidates": candidates or [{"by": "text", "selector": selector}]}
    if by == "css" or selector:
        css = selector or str(raw.get("css") or "")
        return {"by": "css", "selector": css, "candidates": candidates or [{"by": "css", "selector": css}]}
    return {"by": "css", "selector": "", "candidates": candidates}


def raw_action_to_recorder_step(raw: dict[str, Any], page_url: str = "") -> dict[str, Any] | None:
    action = str(raw.get("action") or "").lower()
    name = str(raw.get("name") or "").strip()
    locator = _locator_from_raw(raw)

    if action in {"navigate", "goto", "open"}:
        url = str(raw.get("url") or raw.get("value") or page_url or "").strip()
        if not url:
            return None
        return {
            "action": "goto",
            "selector": {},
            "value": url,
            "page_url": url,
            "meta": {"source": "server_embed", "name": name or f"打开 {url}"},
        }

    if action in {"input", "fill", "type"}:
        return {
            "action": "fill",
            "selector": locator,
            "value": str(raw.get("value") or ""),
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or "输入"},
        }

    if action in {"select_option", "select"}:
        return {
            "action": "select",
            "selector": locator,
            "value": str(raw.get("value") or ""),
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or "选择"},
        }

    if action in {"switch_tab"}:
        return {
            "action": "switch_tab",
            "selector": {},
            "value": str(raw.get("index") or ""),
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or "切换标签页"},
        }

    if action in {"enter_iframe", "exit_iframe"}:
        return {
            "action": action,
            "selector": locator if action == "enter_iframe" else {},
            "value": None,
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or action},
        }

    if action in {"hover"}:
        return {
            "action": "hover",
            "selector": locator,
            "value": None,
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or "悬停"},
        }

    if action in {"right_click", "contextmenu"}:
        return {
            "action": "right_click",
            "selector": locator,
            "value": None,
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or "右键"},
        }

    if action in {"drag", "drag_and_drop"}:
        return {
            "action": "drag",
            "selector": locator,
            "value": str(raw.get("value") or ""),
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or "拖拽"},
        }

    if action in {"press", "keydown"}:
        return {
            "action": "press",
            "selector": {},
            "value": str(raw.get("value") or raw.get("key") or ""),
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or "按键"},
        }

    if action in {"dblclick", "double_click"}:
        return {
            "action": "dblclick",
            "selector": locator,
            "value": None,
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or "双击"},
        }

    if action in {"click"}:
        return {
            "action": "click",
            "selector": locator,
            "value": None,
            "page_url": page_url,
            "meta": {"source": "server_embed", "name": name or "点击"},
        }

    return None


def raw_actions_to_recorder_steps(actions: list[dict[str, Any]], page_url: str = "") -> list[dict[str, Any]]:
    steps: list[dict[str, Any]] = []
    for raw in actions:
        if not isinstance(raw, dict):
            continue
        step = raw_action_to_recorder_step(raw, page_url=page_url)
        if step:
            steps.append(step)
    return steps
