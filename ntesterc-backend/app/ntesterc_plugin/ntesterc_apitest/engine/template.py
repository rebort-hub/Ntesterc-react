# @author: ntesterc
"""模板展开：变量、组合文本、内置函数。"""

from __future__ import annotations

import base64
import hashlib
import re
import secrets
import string
import uuid
from datetime import datetime
from typing import Any

_TEMPLATE_PATTERN = re.compile(r"\{\{([^}]+)\}\}")
_BUILTIN_PATTERN = re.compile(r"^\$([a-zA-Z_][\w]*)(?:\s+(.*))?$")


def _builtin_uuid(_args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return str(uuid.uuid4())


def _builtin_timestamp(_args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return str(int(datetime.now().timestamp()))


def _builtin_timestamp_ms(_args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return str(int(datetime.now().timestamp() * 1000))


def _builtin_datetime(_args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return datetime.now().strftime("%Y-%m-%d %H:%M:%S")


def _builtin_random_int(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    parts = args.split()
    low = int(parts[0]) if parts else 0
    high = int(parts[1]) if len(parts) > 1 else 100
    if low > high:
        low, high = high, low
    return str(secrets.randbelow(high - low + 1) + low)


def _builtin_random_string(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    length = int(args.strip()) if args.strip() else 8
    length = max(1, min(length, 256))
    alphabet = string.ascii_letters + string.digits
    return "".join(secrets.choice(alphabet) for _ in range(length))


def _builtin_md5(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return hashlib.md5(args.encode("utf-8")).hexdigest()


def _builtin_sha256(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return hashlib.sha256(args.encode("utf-8")).hexdigest()


def _builtin_base64_encode(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return base64.b64encode(args.encode("utf-8")).decode("ascii")


def _builtin_base64_decode(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return base64.b64decode(args.encode("ascii")).decode("utf-8", errors="replace")


def _builtin_upper(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return args.upper()


def _builtin_lower(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return args.lower()


def _builtin_length(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    return str(len(args))


def _builtin_substr(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    parts = args.split()
    text = parts[0] if parts else ""
    start = int(parts[1]) if len(parts) > 1 else 0
    length = int(parts[2]) if len(parts) > 2 else len(text)
    return text[start : start + length]


def _builtin_replace(args: str, _variables: dict[str, str], _texts: dict[str, str]) -> str:
    parts = args.split()
    if len(parts) < 3:
        return args
    return parts[0].replace(parts[1], parts[2])


_BUILTIN_HANDLERS: dict[str, Any] = {
    "uuid": _builtin_uuid,
    "timestamp": _builtin_timestamp,
    "timestamp_ms": _builtin_timestamp_ms,
    "datetime": _builtin_datetime,
    "random_int": _builtin_random_int,
    "random_string": _builtin_random_string,
    "md5": _builtin_md5,
    "sha256": _builtin_sha256,
    "base64_encode": _builtin_base64_encode,
    "base64_decode": _builtin_base64_decode,
    "upper": _builtin_upper,
    "lower": _builtin_lower,
    "length": _builtin_length,
    "substr": _builtin_substr,
    "replace": _builtin_replace,
}


def normalize_variable_rows(raw: Any) -> dict[str, str]:
    if raw is None:
        return {}
    if isinstance(raw, dict):
        return {str(k): "" if v is None else str(v) for k, v in raw.items()}
    if isinstance(raw, list):
        out: dict[str, str] = {}
        for item in raw:
            if not isinstance(item, dict):
                continue
            if item.get("enabled") is False:
                continue
            key = str(item.get("key", "")).strip()
            if not key:
                continue
            out[key] = "" if item.get("value") is None else str(item.get("value"))
        return out
    return {}


def normalize_combo_texts(raw: Any) -> dict[str, str]:
    if raw is None:
        return {}
    if isinstance(raw, dict):
        return {str(k): "" if v is None else str(v) for k, v in raw.items()}
    if isinstance(raw, list):
        out: dict[str, str] = {}
        for item in raw:
            if not isinstance(item, dict):
                continue
            name = str(item.get("name") or item.get("key") or "").strip()
            if not name:
                continue
            out[name] = str(item.get("content") or item.get("value") or item.get("text") or "")
        return out
    return {}


def _resolve_expression(expr: str, variables: dict[str, str], texts: dict[str, str]) -> str:
    key = expr.strip()
    if not key:
        return ""
    if key.startswith("text:"):
        text_key = key[5:].strip()
        return texts.get(text_key, "")
    builtin_match = _BUILTIN_PATTERN.match(key)
    if builtin_match:
        fn_name = builtin_match.group(1)
        fn_args = (builtin_match.group(2) or "").strip()
        handler = _BUILTIN_HANDLERS.get(fn_name)
        if handler:
            return handler(fn_args, variables, texts)
    if key in variables:
        return variables[key]
    return ""


def expand_template(value: str, variables: dict[str, str], texts: dict[str, str] | None = None) -> str:
    if not value:
        return value
    texts_map = texts or {}

    def _replace(match: re.Match[str]) -> str:
        inner = match.group(1).strip()
        resolved = _resolve_expression(inner, variables, texts_map)
        if resolved != "" or inner in variables or inner.startswith("text:") or inner.startswith("$"):
            return resolved
        return match.group(0)

    # 多轮展开以支持嵌套变量
    current = value
    for _ in range(5):
        next_val = _TEMPLATE_PATTERN.sub(_replace, current)
        if next_val == current:
            break
        current = next_val
    return current


def expand_mapping(rows: list | dict | None, variables: dict[str, str], texts: dict[str, str] | None = None) -> dict[str, str]:
    base = normalize_variable_rows(rows)
    return {k: expand_template(v, variables, texts) for k, v in base.items()}
