# -*- coding: utf-8 -*-
"""将 ntesterc engine 注册为 plugin.module_uitest.engine（供 playwright_runner / Agent 加载）。"""
from __future__ import annotations

import importlib.util
import sys
import types
from pathlib import Path


def engine_dir() -> Path:
    return Path(__file__).resolve().parent


def register_engine_modules() -> None:
    """注册 plugin.module_uitest.engine.* 模块别名。"""
    if "plugin.module_uitest.engine.playwright_runner" in sys.modules:
        return

    base = engine_dir()
    plugin_root = base.parent.parent  # app/plugin

    if "plugin" not in sys.modules:
        pkg = types.ModuleType("plugin")
        pkg.__path__ = [str(plugin_root)]  # type: ignore[attr-defined]
        sys.modules["plugin"] = pkg

    if "plugin.module_uitest" not in sys.modules:
        mod_pkg = types.ModuleType("plugin.module_uitest")
        mod_pkg.__path__ = [str(base.parent)]  # type: ignore[attr-defined]
        sys.modules["plugin.module_uitest"] = mod_pkg

    if "plugin.module_uitest.engine" not in sys.modules:
        eng_pkg = types.ModuleType("plugin.module_uitest.engine")
        eng_pkg.__path__ = [str(base)]  # type: ignore[attr-defined]
        sys.modules["plugin.module_uitest.engine"] = eng_pkg

    for mod_name in ("paths", "writer", "playwright_runner"):
        alias = f"plugin.module_uitest.engine.{mod_name}"
        if alias in sys.modules:
            continue
        file_path = base / f"{mod_name}.py"
        if not file_path.is_file():
            continue
        spec = importlib.util.spec_from_file_location(alias, file_path)
        if spec is None or spec.loader is None:
            continue
        module = importlib.util.module_from_spec(spec)
        sys.modules[alias] = module
        spec.loader.exec_module(module)
