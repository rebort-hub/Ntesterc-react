# @author: ntesterc
"""Mock 路径匹配引擎。"""

from __future__ import annotations

import re
from typing import Any


def _normalize_path(path: str) -> str:
    p = (path or "/").strip()
    if not p.startswith("/"):
        p = f"/{p}"
    if len(p) > 1 and p.endswith("/"):
        p = p.rstrip("/")
    return p


def pattern_to_regex(pattern: str) -> re.Pattern[str]:
    pat = _normalize_path(pattern)
    parts: list[str] = []
    for seg in pat.split("/"):
        if not seg:
            continue
        if seg.startswith("{") and seg.endswith("}"):
            parts.append(r"[^/]+")
        elif seg.endswith("*"):
            parts.append(re.escape(seg[:-1]) + r".*")
        else:
            parts.append(re.escape(seg))
    body = "/".join(parts)
    return re.compile(rf"^{body}$", re.IGNORECASE)


def path_matches(pattern: str, actual_path: str) -> bool:
    actual = _normalize_path(actual_path)
    pattern_norm = _normalize_path(pattern)
    if pattern_norm == actual:
        return True
    if "{" in pattern_norm or "*" in pattern_norm:
        return bool(pattern_to_regex(pattern_norm).match(actual))
    return pattern_norm.rstrip("/") == actual.rstrip("/")


def pick_mock_rule(
    rules: list[dict[str, Any]],
    *,
    method: str,
    path: str,
) -> dict[str, Any] | None:
    m = (method or "GET").upper()
    enabled_rules = [r for r in rules if r.get("enabled", True)]
    enabled_rules.sort(key=lambda x: (-len(_normalize_path(str(x.get("path_pattern") or "/"))), x.get("sort_order", 0)))
    for rule in enabled_rules:
        if str(rule.get("method") or "GET").upper() != m and str(rule.get("method") or "").upper() != "ANY":
            continue
        if path_matches(str(rule.get("path_pattern") or "/"), path):
            return rule
    return None
