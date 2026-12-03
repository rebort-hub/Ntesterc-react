# -*- coding: utf-8 -*-
"""AI / 草稿 / 用例 flow_data 结构归一化。"""

from __future__ import annotations

import json
from typing import Any

from .script_builder import extract_script_from_flow


def default_flow_data(*, base_url: str = "") -> dict[str, Any]:
    variables: list[dict[str, Any]] = []
    if base_url:
        variables.append(
            {
                "id": "var-base-url",
                "name": "BASE_URL",
                "key": "BASE_URL",
                "value": base_url,
                "description": "基础 URL",
            }
        )
    return {"version": 1, "nodes": [], "script": [], "variables": variables}


def _as_dict(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str) and raw.strip():
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}
    return {}


def _collect_steps_from_case_item(case_item: dict[str, Any]) -> list[dict[str, Any]]:
    for key in ("script", "steps"):
        val = case_item.get(key)
        if isinstance(val, list) and val:
            return [dict(step) if isinstance(step, dict) else {"name": str(step)} for step in val]
    for key in ("flow_data", "flow"):
        val = case_item.get(key)
        if val is None:
            continue
        normalized = normalize_flow_payload(val)
        script = normalized.get("script")
        if isinstance(script, list) and script:
            return [dict(step) if isinstance(step, dict) else {"name": str(step)} for step in script]
    return []


def extract_case_items(content: dict[str, Any]) -> list[dict[str, Any]]:
    for key in ("cases", "test_cases", "scenarios", "items"):
        val = content.get(key)
        if isinstance(val, list) and val:
            return [item for item in val if isinstance(item, dict)]
    return []


def flow_from_case_item(case_item: dict[str, Any]) -> Any:
    for key in ("flow_data", "flow", "script", "steps"):
        val = case_item.get(key)
        if val is not None:
            return val
    steps = _collect_steps_from_case_item(case_item)
    if steps:
        return {"version": 1, "nodes": [], "script": steps, "variables": []}
    return None


def cases_to_flow_payload(cases: list[dict[str, Any]]) -> dict[str, Any]:
    merged_script: list[dict[str, Any]] = []
    variables: list[dict[str, Any]] = []
    for case_item in cases:
        steps = _collect_steps_from_case_item(case_item)
        if steps:
            merged_script.extend(steps)
        flow_obj = _as_dict(case_item.get("flow_data") or case_item.get("flow"))
        vars_raw = flow_obj.get("variables")
        if isinstance(vars_raw, list):
            variables.extend([v for v in vars_raw if isinstance(v, dict)])
    return {"version": 1, "nodes": [], "script": merged_script, "variables": variables}


def extract_flow_source_from_content(content: dict[str, Any]) -> Any:
    for key in ("flow_data", "flow", "orchestration"):
        val = content.get(key)
        if val is not None:
            return val
    for key in ("script", "steps"):
        val = content.get(key)
        if val is not None:
            return val
    cases = extract_case_items(content)
    if cases:
        if len(cases) == 1:
            item_flow = flow_from_case_item(cases[0])
            return item_flow if item_flow is not None else cases_to_flow_payload(cases)
        return cases_to_flow_payload(cases)
    return None


def normalize_flow_payload(flow_obj: Any) -> dict[str, Any]:
    """统一 AI 产出的 flow 结构，确保 script / nodes 可被编排台解析。"""
    if isinstance(flow_obj, str):
        try:
            flow_obj = json.loads(flow_obj)
        except json.JSONDecodeError:
            return default_flow_data()
    if not isinstance(flow_obj, dict):
        if isinstance(flow_obj, list):
            return {"version": 1, "nodes": [], "script": flow_obj, "variables": []}
        return default_flow_data()

    nested = flow_obj.get("flow_data")
    if nested is not None and not flow_obj.get("script") and not flow_obj.get("nodes") and not flow_obj.get("steps"):
        return normalize_flow_payload(nested)

    cases = extract_case_items(flow_obj)
    if cases and not flow_obj.get("script") and not flow_obj.get("steps") and not flow_obj.get("nodes"):
        return normalize_flow_payload(cases_to_flow_payload(cases))

    script = flow_obj.get("script")
    if script is None and flow_obj.get("steps") is not None:
        script = flow_obj.get("steps")
    nodes = flow_obj.get("nodes")

    if (not nodes or not isinstance(nodes, list) or not nodes) and isinstance(script, list) and script:
        normalized = {
            "version": flow_obj.get("version", 1),
            "nodes": [],
            "script": script,
            "variables": flow_obj.get("variables") or [],
        }
        normalized["script"] = extract_script_from_flow(normalized) or script
        return normalized

    if isinstance(nodes, list) and nodes:
        payload = {
            "version": flow_obj.get("version", 1),
            "nodes": nodes,
            "script": flow_obj.get("script") or [],
            "variables": flow_obj.get("variables") or [],
        }
        if not payload["script"]:
            payload["script"] = extract_script_from_flow(payload)
        return payload

    return flow_obj if flow_obj else default_flow_data()


def normalize_stored_flow_data(raw: str | None, *, base_url: str = "") -> str | None:
    if not raw or not str(raw).strip():
        return raw
    try:
        parsed = json.loads(raw)
    except json.JSONDecodeError:
        return raw
    normalized = normalize_flow_payload(parsed)
    if not normalized.get("script") and not normalized.get("nodes"):
        repaired = normalize_flow_payload(extract_flow_source_from_content(_as_dict(parsed)) or {})
        if repaired.get("script") or repaired.get("nodes"):
            normalized = repaired
    if base_url and isinstance(normalized.get("variables"), list):
        has_base = any(
            str(v.get("key") or v.get("name") or "").upper() == "BASE_URL"
            for v in normalized["variables"]
            if isinstance(v, dict)
        )
        if not has_base:
            normalized["variables"].append(
                {
                    "id": "var-base-url",
                    "name": "BASE_URL",
                    "key": "BASE_URL",
                    "value": base_url,
                    "description": "基础 URL",
                }
            )
    return json.dumps(normalized, ensure_ascii=False)
