# @author: ntesterc
"""结构化断言引擎。"""

from __future__ import annotations

import re
from typing import Any

from .context import ExecutionContext
from .json_path import resolve_json_path
from .template import expand_template


_SOURCE_ALIASES = {
    "http_code": "status_code",
    "status": "status_code",
    "status_code": "status_code",
    "response_header": "response_header",
    "header": "response_header",
    "response_body": "response_body",
    "body": "response_body",
    "response_json": "response_json",
    "json": "response_json",
    "duration_ms": "duration_ms",
    "duration": "duration_ms",
}

_OPERATOR_ALIASES = {
    "equals": "eq",
    "equal": "eq",
    "eq": "eq",
    "not_equals": "ne",
    "not_equal": "ne",
    "ne": "ne",
    "gt": "gt",
    "lt": "lt",
    "gte": "gte",
    "lte": "lte",
    "contains": "contains",
    "not_contains": "not_contains",
    "matches": "matches",
    "regex": "matches",
    "in": "in",
    "not_in": "not_in",
    "exists": "exists",
}


def _normalize_rule(rule: dict[str, Any]) -> dict[str, Any]:
    source = str(rule.get("source") or rule.get("kind") or "status_code").lower()
    if source == "structured" and rule.get("source"):
        source = str(rule["source"]).lower()
    source = _SOURCE_ALIASES.get(source, source)
    operator = str(rule.get("operator") or rule.get("op") or "eq").lower()
    operator = _OPERATOR_ALIASES.get(operator, operator)
    expected = rule.get("expected")
    if expected is None:
        expected = rule.get("value")
    path = rule.get("path") or rule.get("json_path") or ""
    message = str(rule.get("message") or rule.get("name") or "").strip()
    enabled = rule.get("enabled", True)
    return {
        "source": source,
        "operator": operator,
        "expected": expected,
        "path": str(path).strip(),
        "message": message,
        "enabled": enabled is not False,
    }


def _read_actual(source: str, path: str, result: dict[str, Any], ctx: ExecutionContext) -> Any:
    if source == "status_code":
        return result.get("status_code")
    if source == "duration_ms":
        return result.get("duration_ms")
    if source == "response_header":
        headers = result.get("response_headers") or {}
        if not isinstance(headers, dict):
            return None
        if not path:
            return headers
        key = path.split(".")[0]
        lowered = {str(k).lower(): v for k, v in headers.items()}
        return lowered.get(key.lower())
    if source == "response_json":
        body = result.get("response_body")
        if path:
            try:
                return resolve_json_path(body, path)
            except Exception:
                return None
        return body
    if source == "response_body":
        text = result.get("response_text")
        if path:
            body = result.get("response_body")
            if isinstance(body, (dict, list)):
                try:
                    return resolve_json_path(body, path)
                except Exception:
                    pass
        return text
    return None


def _compare(operator: str, actual: Any, expected: Any) -> bool:
    if operator == "exists":
        return actual is not None and actual != ""
    if operator == "eq":
        return str(actual) == str(expected)
    if operator == "ne":
        return str(actual) != str(expected)
    if operator in {"gt", "lt", "gte", "lte"}:
        try:
            act_num = float(actual)
            exp_num = float(expected)
        except (TypeError, ValueError):
            return False
        if operator == "gt":
            return act_num > exp_num
        if operator == "lt":
            return act_num < exp_num
        if operator == "gte":
            return act_num >= exp_num
        return act_num <= exp_num
    act_text = "" if actual is None else str(actual)
    exp_text = "" if expected is None else str(expected)
    if operator == "contains":
        return exp_text in act_text
    if operator == "not_contains":
        return exp_text not in act_text
    if operator == "matches":
        try:
            return re.search(exp_text, act_text) is not None
        except re.error:
            return False
    if operator == "in":
        items = expected if isinstance(expected, list) else [x.strip() for x in exp_text.split(",")]
        return act_text in [str(x) for x in items]
    if operator == "not_in":
        items = expected if isinstance(expected, list) else [x.strip() for x in exp_text.split(",")]
        return act_text not in [str(x) for x in items]
    return False


def apply_assertions(
    rules: list | None,
    result: dict[str, Any],
    ctx: ExecutionContext,
) -> list[str]:
    if not rules or not isinstance(rules, list):
        return []
    errors: list[str] = []
    details: list[dict[str, Any]] = []
    for raw in rules:
        if not isinstance(raw, dict):
            continue
        rule = _normalize_rule(raw)
        if not rule["enabled"]:
            continue
        expected = rule["expected"]
        if expected is not None and not isinstance(expected, (list, dict)):
            expected = expand_template(str(expected), ctx.variables, ctx.combo_texts)
        actual = _read_actual(rule["source"], rule["path"], result, ctx)
        passed = _compare(rule["operator"], actual, expected)
        detail = {
            "source": rule["source"],
            "operator": rule["operator"],
            "path": rule["path"],
            "expected": expected,
            "actual": actual,
            "passed": passed,
            "message": rule["message"],
        }
        details.append(detail)
        if not passed:
            label = rule["message"] or f"{rule['source']} {rule['operator']} {expected}"
            errors.append(f"断言失败: {label}（实际: {actual}）")
    result["assert_details"] = details
    return errors
