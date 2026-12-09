# -*- coding: utf-8 -*-
"""录制步骤 → 编排器"""

from __future__ import annotations

from typing import Any


def _selector_to_action_fields(selector: Any) -> dict[str, Any]:

    if isinstance(selector, str):
        text = selector.strip()
        if text.startswith("#"):
            return {"locator": 2, "locator_select": 1, "element": text[1:]}
        if text.startswith("//") or text.startswith(".") or text.startswith("["):
            return {"locator": 1, "element": text}
        return {"locator": 1, "element": text}

    if not isinstance(selector, dict):
        return {"locator": 1, "element": str(selector or "")}

    by = str(selector.get("by") or "").lower()
    if by == "role":
        role = str(selector.get("role") or "button")
        name = str(selector.get("name") or selector.get("role_name") or "")
        return {"locator": 2, "locator_select": 7, "role": role, "element": name}
    if by == "label":
        return {"locator": 2, "locator_select": 3, "element": str(selector.get("selector") or "")}
    if by == "testid":
        return {"locator": 2, "locator_select": 1, "element": f"[data-testid=\"{selector.get('selector')}\"]"}
    if by == "id":
        return {"locator": 2, "locator_select": 1, "element": str(selector.get("selector") or "")}
    if by == "css":
        return {"locator": 1, "element": str(selector.get("selector") or "")}
    if by == "text":
        return {"locator": 2, "locator_select": 2, "element": str(selector.get("selector") or "")}

    if selector.get("role") and selector.get("name"):
        return {
            "locator": 2,
            "locator_select": 7,
            "role": str(selector.get("role")),
            "element": str(selector.get("name")),
        }
    if selector.get("css"):
        return {"locator": 1, "element": str(selector.get("css"))}
    if selector.get("id"):
        return {"locator": 2, "locator_select": 1, "element": str(selector.get("id"))}

    return {"locator": 1, "element": str(selector)}


def recorder_row_to_platform_step(row: dict[str, Any], index: int) -> dict[str, Any]:
    action_name = str(row.get("action") or "click").lower()
    meta = row.get("meta") if isinstance(row.get("meta"), dict) else {}
    selector = row.get("selector")
    value = row.get("value")
    page_url = row.get("page_url")

    if action_name in {"goto", "open", "navigate"}:
        url = str(value or page_url or "").strip()
        return {
            "name": str(meta.get("name") or "打开网址"),
            "type": 0,
            "status": True,
            "component": "打开网址",
            "action": {
                "element": url,
                "before_wait": 1,
                "after_wait": 1,
                "timeout": 15,
            },
        }

    if action_name in {"fill", "input", "type", "append"}:
        fields = _selector_to_action_fields(selector)
        label = str(meta.get("name") or fields.get("element") or f"输入步骤 {index + 1}")
        return {
            "name": label,
            "type": 5,
            "status": True,
            "component": "输入文本",
            "action": {
                **fields,
                "input": str(value or ""),
                "type": 1,
                "before_wait": 1,
                "after_wait": 1,
                "timeout": 15,
            },
        }

    if action_name in {"select", "select_option"}:
        fields = _selector_to_action_fields(selector)
        return {
            "name": str(meta.get("name") or "选择选项"),
            "type": 5,
            "status": True,
            "component": "输入文本",
            "action": {
                **fields,
                "input": str(value or ""),
                "type": 1,
                "before_wait": 1,
                "after_wait": 1,
                "timeout": 15,
            },
        }

    if action_name in {"dblclick", "double_click"}:
        fields = _selector_to_action_fields(selector)
        return {
            "name": str(meta.get("name") or "双击"),
            "type": 2,
            "status": True,
            "component": "双击",
            "action": {**fields, "type": 1, "before_wait": 1, "after_wait": 1, "timeout": 15},
        }

    if action_name in {"hover", "mouseover"}:
        fields = _selector_to_action_fields(selector)
        return {
            "name": str(meta.get("name") or "鼠标悬停"),
            "type": 112,
            "status": True,
            "component": "鼠标移动",
            "action": {**fields, "type": 1, "before_wait": 1, "after_wait": 1, "timeout": 15},
        }

    if action_name in {"right_click", "contextmenu"}:
        fields = _selector_to_action_fields(selector)
        return {
            "name": str(meta.get("name") or "右键点击"),
            "type": 16,
            "status": True,
            "component": "右键点击",
            "action": {**fields, "type": 1, "before_wait": 1, "after_wait": 1, "timeout": 15},
        }

    if action_name in {"drag", "drag_and_drop"}:
        fields = _selector_to_action_fields(selector)
        return {
            "name": str(meta.get("name") or "拖拽"),
            "type": 4,
            "status": True,
            "component": "拖拽",
            "action": {
                **fields,
                "input": str(value or ""),
                "type": 1,
                "before_wait": 1,
                "after_wait": 1,
                "timeout": 15,
            },
        }

    if action_name in {"wait", "sleep"}:
        seconds = str(value or meta.get("seconds") or "1")
        return {
            "name": str(meta.get("name") or "等待时间"),
            "type": 12,
            "status": True,
            "component": "等待时间",
            "action": {"element": seconds, "before_wait": 0, "after_wait": 0, "timeout": 15},
        }

    if action_name in {"press", "keydown"}:
        return {
            "name": str(meta.get("name") or f"按键 {value or ''}"),
            "type": 5,
            "status": True,
            "component": "输入文本",
            "action": {
                "locator": 1,
                "element": "body",
                "input": str(value or ""),
                "type": 1,
                "before_wait": 1,
                "after_wait": 1,
                "timeout": 15,
            },
        }

    if action_name in {"check"}:
        fields = _selector_to_action_fields(selector)
        return {
            "name": str(meta.get("name") or "选中"),
            "type": 102,
            "status": True,
            "component": "选中状态",
            "action": {**fields, "type": 1, "input": "true", "before_wait": 1, "after_wait": 1, "timeout": 15},
        }

    if action_name in {"uncheck"}:
        fields = _selector_to_action_fields(selector)
        return {
            "name": str(meta.get("name") or "取消选中"),
            "type": 102,
            "status": True,
            "component": "选中状态",
            "action": {**fields, "type": 1, "input": "false", "before_wait": 1, "after_wait": 1, "timeout": 15},
        }

    if action_name in {"assert", "assert_text", "verify"}:
        fields = _selector_to_action_fields(selector)
        label = str(meta.get("name") or fields.get("element") or f"断言步骤 {index + 1}")
        return {
            "name": label,
            "type": 1,
            "status": True,
            "component": "断言文本包含",
            "action": {
                **fields,
                "type": 1,
                "before_wait": 1,
                "after_wait": 1,
                "timeout": 15,
                "assert": [{"type": 3, "element": str(value or "")}],
            },
        }

    fields = _selector_to_action_fields(selector)
    return {
        "name": str(meta.get("name") or fields.get("element") or f"点击步骤 {index + 1}"),
        "type": 1,
        "status": True,
        "component": "点击元素",
        "action": {**fields, "type": 1, "before_wait": 1, "after_wait": 1, "timeout": 15},
    }


def recorder_steps_to_platform_script(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [recorder_row_to_platform_step(row, idx) for idx, row in enumerate(rows)]
