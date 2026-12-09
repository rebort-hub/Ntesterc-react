# -*- coding: utf-8 -*-
# @author: ntesterc

"""Built-in AI tool registry.

openharness is optional; when unavailable the tool list is empty.
"""

from __future__ import annotations

from importlib import import_module
from pathlib import Path
from pkgutil import iter_modules
from typing import Any

TOOLS_PACKAGE = "app.tools"

try:
    from openharness.tools.base import BaseTool as _BaseTool
except ImportError:  # optional dependency
    _BaseTool = None  # type: ignore[misc, assignment]


def _import_tool_modules() -> None:
    if _BaseTool is None:
        return
    tools_dir = Path(__file__).resolve().parents[3] / "tools"
    if not tools_dir.is_dir():
        return
    for module_info in iter_modules([str(tools_dir)]):
        module_name = module_info.name
        if module_name.endswith("_tool") or module_name.endswith("_tools"):
            try:
                import_module(f"{TOOLS_PACKAGE}.{module_name}")
            except Exception:
                continue


def _all_subclasses(cls: type) -> set[type]:
    subclasses = set(cls.__subclasses__())
    for subclass in list(subclasses):
        subclasses.update(_all_subclasses(subclass))
    return subclasses


def get_base_tool_list() -> list[type[Any]]:
    if _BaseTool is None:
        return []
    _import_tool_modules()
    return sorted(
        (
            tool_cls
            for tool_cls in _all_subclasses(_BaseTool)
            if tool_cls.__module__.startswith(f"{TOOLS_PACKAGE}.")
        ),
        key=lambda cls: cls.__name__,
    )


base_tool_list = get_base_tool_list()
