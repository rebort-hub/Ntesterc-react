# @author: ntesterc
"""响应变量提取。"""

from __future__ import annotations

import re
from typing import Any

from .json_path import resolve_json_path


def _normalize_extract_rule(rule: dict[str, Any]) -> dict[str, Any]:
    name = str(
        rule.get("name")
        or rule.get("key")
        or rule.get("variable")
        or rule.get("var")
        or ""
    ).strip()
    source = str(rule.get("source") or "response_json").lower()
    path = str(rule.get("path") or rule.get("json_path") or rule.get("expression") or "").strip()
    header_key = str(rule.get("header") or rule.get("header_key") or "").strip()
    regex = str(rule.get("regex") or rule.get("pattern") or "").strip()
    enabled = rule.get("enabled", True)
    return {
        "name": name,
        "source": source,
        "path": path,
        "header_key": header_key,
        "regex": regex,
        "enabled": enabled is not False,
    }


def _extract_one(rule: dict[str, Any], result: dict[str, Any]) -> str | None:
    source = rule["source"]
    if source in {"response_json", "json", "body_json"}:
        body = result.get("response_body")
        if rule["path"]:
            try:
                value = resolve_json_path(body, rule["path"])
                return "" if value is None else str(value)
            except Exception:
                return None
        if body is not None:
            return str(body)
        return None
    if source in {"response_body", "body", "text"}:
        text = str(result.get("response_text") or "")
        if rule["regex"]:
            match = re.search(rule["regex"], text)
            return match.group(1) if match and match.lastindex else (match.group(0) if match else None)
        if rule["path"] and isinstance(result.get("response_body"), (dict, list)):
            try:
                value = resolve_json_path(result.get("response_body"), rule["path"])
                return "" if value is None else str(value)
            except Exception:
                return None
        return text
    if source in {"response_header", "header"}:
        headers = result.get("response_headers") or {}
        if not isinstance(headers, dict):
            return None
        key = rule["header_key"] or rule["path"]
        if not key:
            return None
        lowered = {str(k).lower(): str(v) for k, v in headers.items()}
        return lowered.get(str(key).lower())
    if source in {"status_code", "http_code"}:
        sc = result.get("status_code")
        return None if sc is None else str(sc)
    if source == "cookie":
        headers = result.get("response_headers") or {}
        cookie_header = ""
        if isinstance(headers, dict):
            cookie_header = str(headers.get("set-cookie") or headers.get("Set-Cookie") or "")
        name = rule["name"] or rule["path"]
        if not cookie_header or not name:
            return None
        for part in cookie_header.split(";"):
            if part.strip().startswith(f"{name}="):
                return part.strip().split("=", 1)[1]
        return None
    return None


def apply_extracts(rules: list | None, result: dict[str, Any]) -> dict[str, str]:
    if not rules or not isinstance(rules, list):
        return {}
    extracted: dict[str, str] = {}
    details: list[dict[str, Any]] = []
    for raw in rules:
        if not isinstance(raw, dict):
            continue
        rule = _normalize_extract_rule(raw)
        if not rule["enabled"] or not rule["name"]:
            continue
        value = _extract_one(rule, result)
        if value is not None:
            extracted[rule["name"]] = value
        details.append({"name": rule["name"], "value": value, "source": rule["source"], "path": rule["path"]})
    result["extract_details"] = details
    return extracted
