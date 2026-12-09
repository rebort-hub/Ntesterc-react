# @author: ntesterc
"""JSONPath 轻量解析（点号 + 数组下标）。"""

from __future__ import annotations

import re
from typing import Any


def resolve_json_path(payload: Any, json_path: str) -> Any:
    path = (json_path or "").strip()
    if not path or path == "$":
        return payload
    if path.startswith("$."):
        path = path[2:]
    elif path.startswith("$"):
        path = path[1:].lstrip(".")
    current = payload
    for segment in path.split("."):
        if not segment:
            continue
        match = re.match(r"^([^\[]+)(\[(\d+)\])?$", segment)
        if not match:
            raise ValueError(f"无效路径段: {segment}")
        key = match.group(1)
        index = match.group(3)
        if isinstance(current, dict):
            current = current.get(key)
        else:
            raise ValueError(f"无法访问键 {key}")
        if index is not None:
            if not isinstance(current, list):
                raise ValueError(f"{key} 不是数组")
            current = current[int(index)]
    return current
