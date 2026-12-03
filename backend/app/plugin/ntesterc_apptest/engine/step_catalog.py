# -*- coding: utf-8 -*-
# @author: ntesterc
"""APP 步骤目录 — 编排组件"""

from __future__ import annotations

from typing import Any

# type -> (component_name, action_key)
APP_STEP_TYPES: dict[int, tuple[str, str]] = {
    1: ("启动应用", "launch_app"),
    2: ("等待", "wait"),
    3: ("点击", "tap"),
    4: ("输入文本", "input"),
    5: ("滑动", "swipe"),
    6: ("查找元素", "find_element"),
    7: ("断言", "assert"),
    8: ("截图", "screenshot"),
    9: ("返回键", "back"),
    10: ("回到桌面", "home"),
    11: ("进入后台", "recent_task"),
    12: ("长按", "long_press"),
    13: ("滚动", "scroll"),
    14: ("隐藏键盘", "hide_keyboard"),
    15: ("获取文本", "get_text"),
    16: ("安装应用", "install_app"),
    17: ("按键", "keyevent"),
    18: ("Shell命令", "shell"),
}

COMPONENT_ACTION: dict[str, str] = {name: action for name, action in APP_STEP_TYPES.values()}
TYPE_ACTION: dict[int, str] = {type_id: action for type_id, (_, action) in APP_STEP_TYPES.items()}

LEGACY_COMPONENT_ALIASES: dict[str, str] = {
    "点击坐标": "点击",
    "点击元素": "点击",
}

LEGACY_ACTION_ALIASES: dict[str, str] = {
    "launch": "launch_app",
    "sleep": "wait",
    "tap_element": "tap",
}


def resolve_component(name: str) -> str:
    return LEGACY_COMPONENT_ALIASES.get(name, name)


def resolve_action(action: str) -> str:
    lower = (action or "").lower()
    return LEGACY_ACTION_ALIASES.get(lower, lower)


def step_log_meta(step: dict[str, Any]) -> dict[str, Any]:

    meta: dict[str, Any] = {}
    for key in ("name", "label", "description"):
        value = step.get(key)
        if value:
            meta[key] = value
    return meta


def action_from_node(node: dict[str, Any]) -> str:
    component = resolve_component(str(node.get("component") or node.get("name") or ""))
    payload = node.get("action") if isinstance(node.get("action"), dict) else {}
    action_type = str(payload.get("action_type") or "")
    if action_type:
        return resolve_action(action_type)
    if component in COMPONENT_ACTION:
        return COMPONENT_ACTION[component]
    step_type = int(node.get("type") or 0)
    if step_type in TYPE_ACTION:
        return TYPE_ACTION[step_type]
    legacy = str(node.get("action") or "")
    if legacy:
        return resolve_action(legacy)
    return ""
