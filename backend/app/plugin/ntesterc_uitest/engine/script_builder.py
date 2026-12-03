# -*- coding: utf-8 -*-
"""flow_data / 编排节点 → 可执行 script[] 格式。"""
from __future__ import annotations

import json
from typing import Any

from .step_catalog import COMPONENT_TYPE_MAP, TYPE_TO_COMPONENT, get_step_catalog


def _parse_flow(flow_data: str | dict[str, Any] | None) -> dict[str, Any]:
    if not flow_data:
        return {}
    if isinstance(flow_data, dict):
        return flow_data
    try:
        parsed = json.loads(flow_data)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        return {}


def _infer_step_type(step: dict[str, Any]) -> int:
    """根据 component/name 纠正步骤类型，避免「打开网址」被当成点击步骤。"""
    name = str(step.get("name") or step.get("title") or "")
    comp = str(step.get("component") or step.get("typeName") or name)
    action = step.get("action") if isinstance(step.get("action"), dict) else {}
    url = str((action or {}).get("element") or "").strip()

    mapped = COMPONENT_TYPE_MAP.get(comp) or COMPONENT_TYPE_MAP.get(name)
    raw_type = step.get("type")
    if raw_type is not None and raw_type != "":
        try:
            step_type = int(raw_type)
        except (TypeError, ValueError):
            step_type = mapped if mapped is not None else 1
    else:
        step_type = mapped if mapped is not None else 1

    if step_type in (0, 13):
        return step_type

    if mapped == 0:
        return 0
    open_names = ("打开网址", "打开页面")
    if any(token in name for token in open_names) or comp in open_names:
        url = str((action or {}).get("element") or step.get("url") or "").strip()
        if url.startswith("http") or not (action or {}).get("element_id"):
            return 0
    if mapped is not None:
        return mapped
    return step_type


def normalize_script_steps(script: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for step in script:
        row = dict(step)
        row["type"] = _infer_step_type(row)
        action = dict(row.get("action") or {})
        if row["type"] == 0 and not str(action.get("element") or "").strip():
            action["element"] = row.get("url") or row.get("value") or "https://"
        row["action"] = action
        children = row.get("children")
        if isinstance(children, list) and children:
            row["children"] = normalize_script_steps(children)
        out.append(row)
    return out


_LEGACY_ACTION_TYPE: dict[str, int] = {
    "goto": 0,
    "open": 0,
    "navigate": 0,
    "click": 1,
    "dblclick": 2,
    "double_click": 2,
    "fill": 5,
    "input": 5,
    "type": 5,
    "wait": 12,
    "sleep": 12,
}


def extract_script_from_legacy_steps_json(steps_json: str | None) -> list[dict[str, Any]]:
    """解析用例表单中的 legacy steps_json（如 action/url/selector 格式）。"""
    if not steps_json or not str(steps_json).strip():
        return []
    try:
        data = json.loads(steps_json)
    except json.JSONDecodeError:
        return []

    if isinstance(data, dict):
        meta_type = str(data.get("type") or "")
        if meta_type in {"test_plan", "orchestration"}:
            return []
        nested = data.get("steps")
        if isinstance(nested, list):
            data = nested
        else:
            return []

    if not isinstance(data, list) or not data:
        return []

    out: list[dict[str, Any]] = []
    for index, item in enumerate(data):
        if not isinstance(item, dict):
            continue
        if item.get("type") is not None and isinstance(item.get("action"), dict):
            out.append(dict(item))
            continue

        action_name = str(item.get("action") or "").lower()
        step_type = int(item.get("type") or _LEGACY_ACTION_TYPE.get(action_name, 1))
        name = str(item.get("name") or TYPE_TO_COMPONENT.get(step_type, action_name or f"步骤 {index + 1}"))
        action: dict[str, Any] = {
            "before_wait": 1,
            "after_wait": 1,
            "timeout": 15,
        }

        if step_type == 0:
            action["element"] = item.get("url") or item.get("target") or item.get("value") or ""
            name = "打开网址"
        elif step_type in (5, 6):
            action["input"] = item.get("value") or item.get("text") or ""
            action["type"] = 1
            action["locator"] = 1
            action["element"] = item.get("selector") or item.get("locator") or ""
        elif step_type == 12:
            action["element"] = str(item.get("seconds") or item.get("value") or item.get("element") or "3")
        else:
            action["type"] = 1
            action["locator"] = 1
            action["element"] = item.get("selector") or item.get("locator") or item.get("element") or ""

        out.append(
            {
                "name": name,
                "type": step_type,
                "status": item.get("status", True),
                "action": action,
            }
        )
    return normalize_script_steps(out)


def extract_script_from_platform_json(raw: str | None) -> list[dict[str, Any]]:
    """解析编排同步后的 steps_json（含 name/type/action 的平台 script 数组）。"""
    if not raw or not str(raw).strip():
        return []
    try:
        data = json.loads(raw)
    except json.JSONDecodeError:
        return []
    if not isinstance(data, list) or not data:
        return []
    if not isinstance(data[0], dict):
        return []
    if data[0].get("type") is None or not isinstance(data[0].get("action"), dict):
        return []
    return normalize_script_steps([dict(step) for step in data if isinstance(step, dict)])


def extract_script_from_case(
    flow_data: str | dict[str, Any] | None,
    steps_json: str | None = None,
) -> list[dict[str, Any]]:
    """统一从 flow_data（编排）或 steps_json 提取可执行 script。"""
    steps = extract_script_from_flow(flow_data)
    if steps:
        return steps
    steps = extract_script_from_platform_json(steps_json)
    if steps:
        return steps
    return extract_script_from_legacy_steps_json(steps_json)


def script_to_steps_json(script: list[dict[str, Any]]) -> str:
    """将编排 script 序列化为 steps_json 字段（与执行引擎一致）。"""
    return json.dumps(script, ensure_ascii=False)


def extract_script_from_flow(flow_data: str | dict[str, Any] | None) -> list[dict[str, Any]]:
    """从用例 flow_data 提取可执行 script 列表（优先 nodes，与前端 serializeFlowData 一致）。"""
    flow = _parse_flow(flow_data)
    if not flow:
        return []
    nodes = flow.get("nodes")
    if isinstance(nodes, list) and nodes:
        return normalize_script_steps(nodes_to_script(nodes))
    script = flow.get("script")
    if isinstance(script, list) and script:
        return normalize_script_steps([dict(s) for s in script])
    return []


def nodes_to_script(nodes: list[dict[str, Any]]) -> list[dict[str, Any]]:
    out: list[dict[str, Any]] = []
    for node in nodes:
        title = str(node.get("title") or node.get("name") or node.get("label") or "步骤")
        comp = str(node.get("component") or node.get("typeName") or title)
        step_type = _infer_step_type(
            {
                "name": title,
                "component": comp,
                "type": node.get("type"),
                "action": node.get("action") or {},
            }
        )
        action = dict(node.get("action") or {})
        if step_type == 0 and not action.get("element"):
            action["element"] = node.get("url") or node.get("value") or ""
        if step_type == 5 and "input" not in action:
            action["input"] = node.get("value") or node.get("text") or ""
        if node.get("elementId"):
            action.setdefault("type", 2)
            eid = node["elementId"]
            action["element_id"] = [int(eid)] if isinstance(eid, (int, str)) else eid
        if node.get("assertions"):
            action["assert"] = node["assertions"]
        elif node.get("assert"):
            action["assert"] = node["assert"]
        step: dict[str, Any] = {
            "name": title,
            "type": step_type,
            "status": node.get("status", True),
            "component": comp,
            "action": action,
        }
        children = node.get("children")
        if children:
            step["children"] = nodes_to_script(children)
        out.append(step)
    return out


def merge_case_scripts(scripts: list[list[dict[str, Any]]]) -> list[dict[str, Any]]:
    merged: list[dict[str, Any]] = []
    for steps in scripts:
        merged.extend(steps)
    return merged
