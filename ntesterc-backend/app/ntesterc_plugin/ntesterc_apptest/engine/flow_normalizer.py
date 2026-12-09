# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import json
from typing import Any

from .step_catalog import APP_STEP_TYPES, COMPONENT_ACTION, action_from_node, resolve_action


def _payload_dict(node: dict[str, Any]) -> dict[str, Any]:
    action = node.get("action")
    return action if isinstance(action, dict) else {}


def _resolve_step_name(node: dict[str, Any], action_name: str, default_name: str) -> str:
    raw_name = str(node.get("name") or "").strip()
    component = str(node.get("component") or "").strip()
    if not raw_name:
        return default_name
    lowered = raw_name.lower()
    if raw_name in (component, action_name) or lowered in {action_name.lower(), component.lower()}:
        return default_name
    if lowered in {action.lower() for action in COMPONENT_ACTION.values()}:
        return default_name
    if raw_name in COMPONENT_ACTION:
        return raw_name
    return raw_name


def _step_label_from_node(node: dict[str, Any], action_name: str) -> str:
    payload = _payload_dict(node)
    if action_name == "launch_app":
        return str(payload.get("package") or payload.get("element") or "启动应用")
    if action_name == "wait":
        if payload.get("wait_mode") == "appear":
            return f"等待出现 {payload.get('locator_value') or ''}"
        if payload.get("wait_mode") == "disappear":
            return f"等待消失 {payload.get('locator_value') or ''}"
        seconds = payload.get("seconds")
        if seconds is None and payload.get("ms") is not None:
            seconds = float(payload.get("ms")) / 1000
        return f"等待 {seconds or 2}s"
    if action_name == "tap":
        if payload.get("locator_type") == "coordinates" or (
            payload.get("x") is not None and not payload.get("locator_value")
        ):
            return f"坐标 ({payload.get('x')}, {payload.get('y')})"
        return f"{payload.get('locator_type') or 'id'}:{payload.get('locator_value') or '元素'}"
    if action_name == "input":
        return str(payload.get("value") or payload.get("input") or "输入文本")
    if action_name in ("swipe", "scroll"):
        direction = payload.get("direction") or "up"
        return f"{'滚动' if action_name == 'scroll' else '滑动'} {direction}"
    if action_name == "find_element":
        return f"查找 {payload.get('locator_value') or ''}"
    if action_name == "assert":
        return f"断言 {payload.get('assert_type') or 'element_exists'}"
    if action_name == "screenshot":
        return "截图"
    if action_name == "back":
        return "返回键"
    if action_name == "home":
        return "回到桌面"
    if action_name == "recent_task":
        return "进入后台"
    if action_name == "long_press":
        return f"长按 {payload.get('duration') or 2000}ms"
    if action_name == "hide_keyboard":
        return "隐藏键盘"
    if action_name == "get_text":
        return f"获取文本 {payload.get('locator_value') or ''}"
    if action_name == "install_app":
        return str(payload.get("app_path") or "安装应用")
    if action_name == "keyevent":
        return f"按键 {payload.get('code') or '66'}"
    if action_name == "shell":
        return str(payload.get("command") or "Shell")
    description = str(node.get("description") or "").strip()
    if description:
        return description
    return str(node.get("name") or node.get("component") or action_name)


def _node_to_runner_step(node: dict[str, Any]) -> dict[str, Any] | None:
    if node.get("status") is False:
        return None
    action_name = action_from_node(node)
    if not action_name:
        return None
    payload = _payload_dict(node)
    step: dict[str, Any] = {"action": action_name}

    if action_name == "launch_app":
        step["package"] = payload.get("package") or payload.get("element")
        if payload.get("activity"):
            step["activity"] = payload.get("activity")
    elif action_name == "wait":
        step["wait_mode"] = payload.get("wait_mode") or "seconds"
        if step["wait_mode"] == "seconds":
            if payload.get("seconds") is not None:
                step["seconds"] = float(payload.get("seconds"))
            elif payload.get("ms") is not None:
                step["seconds"] = float(payload.get("ms")) / 1000
            else:
                step["seconds"] = 2
        else:
            step["locator_type"] = payload.get("locator_type")
            step["locator_value"] = payload.get("locator_value")
            step["timeout"] = int(payload.get("timeout") or 10)
    elif action_name == "tap":
        if payload.get("locator_type") == "coordinates" or (
            payload.get("x") is not None and not payload.get("locator_value")
        ):
            step["x"] = int(payload.get("x") or 0)
            step["y"] = int(payload.get("y") or 0)
        else:
            step["locator_type"] = payload.get("locator_type")
            step["locator_value"] = payload.get("locator_value")
    elif action_name == "input":
        step["value"] = str(payload.get("value") or payload.get("input") or "")
        step["locator_type"] = payload.get("locator_type")
        step["locator_value"] = payload.get("locator_value")
        if payload.get("x") is not None:
            step["x"] = int(payload.get("x"))
        if payload.get("y") is not None:
            step["y"] = int(payload.get("y"))
    elif action_name in ("swipe", "scroll"):
        step["direction"] = payload.get("direction") or "up"
        step["distance"] = int(payload.get("distance") or 500)
    elif action_name == "find_element":
        step["locator_type"] = payload.get("locator_type")
        step["locator_value"] = payload.get("locator_value")
        if payload.get("save_to"):
            step["save_to"] = payload.get("save_to")
    elif action_name == "assert":
        step["assert_type"] = payload.get("assert_type") or "element_exists"
        step["locator_type"] = payload.get("locator_type")
        step["locator_value"] = payload.get("locator_value")
        if payload.get("expected"):
            step["expected"] = payload.get("expected")
    elif action_name == "screenshot":
        if payload.get("save_to_var"):
            step["save_to_var"] = payload.get("save_to_var")
    elif action_name == "long_press":
        step["locator_type"] = payload.get("locator_type")
        step["locator_value"] = payload.get("locator_value")
        step["duration"] = int(payload.get("duration") or 2000)
    elif action_name == "get_text":
        step["locator_type"] = payload.get("locator_type")
        step["locator_value"] = payload.get("locator_value")
        if payload.get("save_to_var"):
            step["save_to_var"] = payload.get("save_to_var")
    elif action_name == "install_app":
        step["app_path"] = payload.get("app_path")
    elif action_name == "keyevent":
        step["code"] = str(payload.get("code") or payload.get("element") or "4")
    elif action_name == "shell":
        step["command"] = str(payload.get("command") or payload.get("element") or "")

    element_id = node.get("elementId") or payload.get("element_id")
    if element_id is not None:
        step["element_id"] = element_id
    step_type = int(node.get("type") or 0)
    default_name = APP_STEP_TYPES.get(step_type, ("步骤", ""))[0]
    step["name"] = _resolve_step_name(node, action_name, default_name)
    step["label"] = _step_label_from_node(node, action_name)
    description = str(node.get("description") or "").strip()
    if description:
        step["description"] = description
    return step


def _normalize_runner_step(step: dict[str, Any]) -> dict[str, Any]:
    action = resolve_action(str(step.get("action") or ""))
    if not action:
        return step
    normalized = dict(step)
    normalized["action"] = action
    if action == "wait" and "seconds" not in normalized and normalized.get("ms") is not None:
        normalized["seconds"] = float(normalized["ms"]) / 1000
        normalized.setdefault("wait_mode", "seconds")
    return normalized


def extract_runner_steps_from_flow(flow_data: str) -> list[dict[str, Any]]:
    try:
        parsed = json.loads(flow_data)
    except json.JSONDecodeError:
        return []
    if isinstance(parsed, list):
        return [_normalize_runner_step(item) for item in parsed if isinstance(item, dict)]
    if not isinstance(parsed, dict):
        return []
    nodes = parsed.get("nodes")
    if isinstance(nodes, list) and nodes:
        steps: list[dict[str, Any]] = []
        for node in nodes:
            if not isinstance(node, dict):
                continue
            converted = _node_to_runner_step(node)
            if converted:
                steps.append(converted)
        return steps
    script = parsed.get("script") or parsed.get("steps")
    if isinstance(script, list):
        return [_normalize_runner_step(item) for item in script if isinstance(item, dict) and item.get("action")]
    return []


def flow_data_to_steps_json(flow_data: str) -> str:
    steps = extract_runner_steps_from_flow(flow_data)
    return json.dumps(steps, ensure_ascii=False, indent=2)
