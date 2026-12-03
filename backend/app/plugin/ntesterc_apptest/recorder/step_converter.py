# -*- coding: utf-8 -*-
# @author: ntesterc
"""录制步骤 → APP 编排器 flow_data 节点。"""

from __future__ import annotations

import uuid
from typing import Any

from ..engine.step_catalog import APP_STEP_TYPES, resolve_action

_ACTION_TO_TYPE: dict[str, int] = {action: type_id for type_id, (_, action) in APP_STEP_TYPES.items()}


def _node_id(index: int) -> str:
    return f"app-rec-{index}-{uuid.uuid4().hex[:8]}"


def _component_for_action(action: str) -> str:
    action = resolve_action(action)
    for type_id, (name, act) in APP_STEP_TYPES.items():
        if act == action:
            return name
    return "点击"


def recorder_row_to_flow_node(row: dict[str, Any], index: int) -> dict[str, Any]:
    action = resolve_action(str(row.get("action") or "tap"))
    locator = row.get("locator") if isinstance(row.get("locator"), dict) else {}
    value = row.get("value")
    meta = row.get("meta") if isinstance(row.get("meta"), dict) else {}
    step_type = _ACTION_TO_TYPE.get(action, 3)
    component = _component_for_action(action)
    payload: dict[str, Any] = {"action_type": action}

    if action == "launch_app":
        payload["package"] = str(value or row.get("package_name") or locator.get("package") or "")
        payload["activity"] = locator.get("activity") or ""
    elif action == "wait":
        payload["wait_mode"] = locator.get("wait_mode") or "seconds"
        if payload["wait_mode"] == "seconds":
            payload["seconds"] = float(locator.get("seconds") or value or 2)
        else:
            payload["locator_type"] = locator.get("locator_type") or "id"
            payload["locator_value"] = locator.get("locator_value") or ""
            payload["timeout"] = int(locator.get("timeout") or 10)
    elif action == "tap":
        if locator.get("locator_type") == "coordinates" or locator.get("x") is not None:
            payload["locator_type"] = "coordinates"
            payload["x"] = int(locator.get("x") or 0)
            payload["y"] = int(locator.get("y") or 0)
        else:
            payload["locator_type"] = locator.get("locator_type") or "id"
            payload["locator_value"] = locator.get("locator_value") or ""
    elif action == "input":
        payload["value"] = str(value or "")
        payload["locator_type"] = locator.get("locator_type") or "id"
        payload["locator_value"] = locator.get("locator_value") or ""
        if locator.get("x") is not None:
            payload["x"] = locator.get("x")
            payload["y"] = locator.get("y")
    elif action in {"swipe", "scroll"}:
        payload["direction"] = locator.get("direction") or "up"
        payload["distance"] = int(locator.get("distance") or 500)
    elif action == "find_element":
        payload["locator_type"] = locator.get("locator_type") or "id"
        payload["locator_value"] = locator.get("locator_value") or ""
        payload["save_to"] = locator.get("save_to") or ""
    elif action == "assert":
        payload["assert_type"] = locator.get("assert_type") or "element_exists"
        payload["locator_type"] = locator.get("locator_type") or "id"
        payload["locator_value"] = locator.get("locator_value") or ""
        payload["expected"] = value or locator.get("expected") or ""
    elif action == "screenshot":
        payload["save_to_var"] = locator.get("save_to_var") or value or ""
    elif action == "long_press":
        payload["locator_type"] = locator.get("locator_type") or "id"
        payload["locator_value"] = locator.get("locator_value") or ""
        payload["duration"] = int(locator.get("duration") or 2000)
        if locator.get("x") is not None:
            payload["locator_type"] = "coordinates"
            payload["x"] = locator.get("x")
            payload["y"] = locator.get("y")
    elif action == "get_text":
        payload["locator_type"] = locator.get("locator_type") or "id"
        payload["locator_value"] = locator.get("locator_value") or ""
        payload["save_to_var"] = locator.get("save_to_var") or value or ""
    elif action == "install_app":
        payload["app_path"] = str(value or locator.get("app_path") or "")
    elif action == "keyevent":
        payload["code"] = str(value or locator.get("code") or "66")
    elif action == "shell":
        payload["command"] = str(value or locator.get("command") or "")

    return {
        "id": _node_id(index),
        "component": component,
        "name": str(meta.get("name") or component),
        "type": step_type,
        "status": True,
        "description": str(meta.get("description") or ""),
        "action": payload,
    }


def recorder_steps_to_flow_nodes(rows: list[dict[str, Any]]) -> list[dict[str, Any]]:
    return [recorder_row_to_flow_node(row, idx) for idx, row in enumerate(rows)]


def recorder_row_to_runner_step(row: dict[str, Any]) -> dict[str, Any] | None:
    from ..engine.flow_normalizer import _node_to_runner_step

    node = recorder_row_to_flow_node(row, 0)
    return _node_to_runner_step(node)
