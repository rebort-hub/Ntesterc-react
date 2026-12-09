# @author: ntesterc



from __future__ import annotations

import json
import uuid
from typing import Any

from app.ntesterc_plugin.ntesterc_apptest.engine.flow_normalizer import flow_data_to_steps_json
from app.ntesterc_plugin.ntesterc_apptest.recorder.step_converter import recorder_steps_to_flow_nodes
from app.ntesterc_plugin.ntesterc_uitest.engine.flow_normalizer import default_flow_data, normalize_stored_flow_data
from app.ntesterc_plugin.ntesterc_uitest.engine.script_builder import script_to_steps_json
from app.ntesterc_plugin.ntesterc_uitest.recorder.step_converter import recorder_steps_to_platform_script


def _as_list(value: Any) -> list[Any]:
    return value if isinstance(value, list) else []


def _as_dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def get_automation_steps(draft: Any) -> list[dict[str, Any]]:
    content = _as_dict(getattr(draft, "content", None))
    steps = content.get("automation_steps")
    if isinstance(steps, list) and steps:
        return [item for item in steps if isinstance(item, dict)]
    return []


def get_draft_content(draft: Any) -> dict[str, Any]:
    return _as_dict(getattr(draft, "content", None))


def _step_id(index: int) -> str:
    return f"gen-{index}-{uuid.uuid4().hex[:8]}"


def _ui_recorder_row(step: dict[str, Any]) -> dict[str, Any]:
    action = str(step.get("action") or "").lower()
    selector = step.get("selector")
    locator = step.get("locator")
    if selector is None and isinstance(locator, dict):
        selector = locator
    row: dict[str, Any] = {
        "action": action,
        "selector": selector,
        "value": step.get("value") or step.get("url") or step.get("text"),
        "page_url": step.get("url"),
        "meta": {"name": step.get("name") or step.get("label") or action},
    }
    if action in {"goto", "open", "navigate"} and step.get("url"):
        row["value"] = step.get("url")
    return row


def _app_recorder_row(step: dict[str, Any]) -> dict[str, Any]:
    action = str(step.get("action") or "").lower()
    locator = step.get("locator") if isinstance(step.get("locator"), dict) else {}
    row: dict[str, Any] = {
        "action": action,
        "locator": locator,
        "value": step.get("value") or step.get("package") or step.get("package_name"),
        "package_name": step.get("package_name") or step.get("package"),
        "meta": {"name": step.get("name") or step.get("label") or action},
    }
    if action == "launch_app" and not row["value"]:
        row["value"] = step.get("package_name") or step.get("package")
    return row


def script_to_ui_nodes(script: list[dict[str, Any]]) -> list[dict[str, Any]]:
    nodes: list[dict[str, Any]] = []
    for index, step in enumerate(script):
        nodes.append(
            {
                "id": _step_id(index),
                "component": str(step.get("component") or ""),
                "name": str(step.get("name") or f"步骤 {index + 1}"),
                "type": int(step.get("type") or 1),
                "status": step.get("status", True) is not False,
                "description": str(step.get("description") or ""),
                "action": dict(step.get("action") or {}),
            }
        )
    return nodes


def build_ui_flow_payload(
    automation_steps: list[dict[str, Any]],
    *,
    base_url: str = "",
) -> tuple[str, str]:
    rows = [_ui_recorder_row(step) for step in automation_steps]
    script = recorder_steps_to_platform_script(rows)
    nodes = script_to_ui_nodes(script)
    flow_obj = default_flow_data(base_url=base_url)
    flow_obj["nodes"] = nodes
    flow_obj["script"] = script
    flow_data = normalize_stored_flow_data(json.dumps(flow_obj, ensure_ascii=False), base_url=base_url) or "{}"
    steps_json = script_to_steps_json(script) if script else "[]"
    return flow_data, steps_json


def build_app_flow_payload(automation_steps: list[dict[str, Any]]) -> tuple[str, str]:
    rows = [_app_recorder_row(step) for step in automation_steps]
    nodes = recorder_steps_to_flow_nodes(rows)
    flow_obj = {"version": 1, "nodes": nodes, "script": [], "variables": []}
    flow_data = json.dumps(flow_obj, ensure_ascii=False)
    steps_json = flow_data_to_steps_json(flow_data)
    return flow_data, steps_json


def resolve_api_fields(draft: Any, automation_steps: list[dict[str, Any]]) -> dict[str, Any]:
    content = get_draft_content(draft)
    step = automation_steps[0] if automation_steps else {}
    method = str(content.get("method") or step.get("method") or "GET").upper()
    path = str(content.get("path") or step.get("path") or "/")
    headers = content.get("headers") if isinstance(content.get("headers"), dict) else step.get("headers")
    body = content.get("body") if content.get("body") is not None else step.get("body")
    expected_status = int(content.get("expected_status") or step.get("expected_status") or 200)
    assertion = str(content.get("assertion") or step.get("assertion") or draft.expected_result or "")
    return {
        "method": method,
        "path": path,
        "headers": headers if isinstance(headers, dict) else {},
        "body": body if isinstance(body, dict) else {},
        "expected_status": expected_status,
        "assertion": assertion,
    }


def build_api_case_config(draft: Any, automation_steps: list[dict[str, Any]]) -> dict[str, Any]:
    fields = resolve_api_fields(draft, automation_steps)
    headers = fields["headers"]
    body = fields["body"]
    header_rows = [
        {
            "id": f"h-{index}",
            "key": key,
            "value": str(value),
            "type": "string",
            "required": False,
            "description": "",
        }
        for index, (key, value) in enumerate(headers.items())
    ]
    return {
        "bodyType": "raw",
        "rawContentType": "application/json",
        "rawBody": json.dumps(body, ensure_ascii=False, indent=2) if body else "{}",
        "headerRows": header_rows
        or [{"id": "h-0", "key": "", "value": "", "type": "string", "required": False, "description": ""}],
        "expectedStatusCode": fields["expected_status"],
        "expectedBody": fields["assertion"],
        "assertType": "json",
        "execResult": "pending",
        "execMode": "http",
        "source": "case_generation",
        "category": getattr(draft, "category", None),
        "preconditions": getattr(draft, "preconditions", None) or [],
        "automation_steps": automation_steps,
        "tags": getattr(draft, "tags", None) or [],
    }


def describe_automation_step(step: dict[str, Any], test_type: str) -> tuple[str, str, str]:
    name = str(step.get("name") or step.get("label") or "").strip()
    action = str(step.get("action") or "").lower()
    if test_type == "web":
        if action in {"goto", "open", "navigate"}:
            url = str(step.get("url") or step.get("value") or "")
            text = name or f"打开 {url}"
            return text, url, "页面加载成功"
        selector = step.get("selector")
        sel_text = ""
        if isinstance(selector, dict):
            sel_text = str(selector.get("selector") or selector.get("name") or "")
        elif selector:
            sel_text = str(selector)
        value = str(step.get("value") or step.get("text") or "")
        text = name or f"{action} {sel_text}".strip()
        expected = value if action in {"assert_text", "assert", "verify"} else "操作成功"
        return text, value, expected
    if test_type in {"mobile", "harmonyos"}:
        locator = step.get("locator") if isinstance(step.get("locator"), dict) else {}
        loc_val = str(locator.get("locator_value") or step.get("value") or "")
        text = name or f"{action} {loc_val}".strip()
        expected = str(step.get("value") or "") if action == "assert" else "操作成功"
        return text, loc_val, expected
    if test_type == "api":
        method = str(step.get("method") or "GET").upper()
        path = str(step.get("path") or "/")
        text = name or f"{method} {path}"
        expected = str(step.get("expected_status") or step.get("assertion") or "请求成功")
        body = step.get("body")
        test_data = json.dumps(body, ensure_ascii=False) if isinstance(body, dict) else str(body or "")
        return text, test_data, expected
    return name or action, "", ""


def automation_steps_to_manual_steps(
    automation_steps: list[dict[str, Any]],
    test_type: str,
) -> list[dict[str, Any]]:
    manual: list[dict[str, Any]] = []
    for index, step in enumerate(automation_steps, start=1):
        action_text, test_data, expected = describe_automation_step(step, test_type)
        manual.append(
            {
                "step_number": index,
                "action": action_text,
                "expected_result": expected,
                "test_data": test_data,
            }
        )
    return manual
