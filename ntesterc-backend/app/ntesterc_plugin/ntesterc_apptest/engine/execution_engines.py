# -*- coding: utf-8 -*-
# @author: ntesterc
"""APP 自动化执行引擎枚举与解析。"""

from __future__ import annotations

import json
from enum import Enum
from typing import Any


class AppExecutionEngine(str, Enum):
    """APP 步骤执行引擎"""

    ADB = "adb"  # Android：ADB / Agent shell（轻量，设备云默认）
    APPIUM = "appium"  # Appium UiAutomator2 / XCUITest
    HYPIUM = "hypium"  # 鸿蒙 Hypium
    HDC = "hdc"  # 鸿蒙 HDC 命令行


PLATFORM_DEFAULT_ENGINE: dict[str, AppExecutionEngine] = {
    "android": AppExecutionEngine.ADB,
    "ios": AppExecutionEngine.APPIUM,
    "harmonyos": AppExecutionEngine.HDC,
}

PLATFORM_ALLOWED_ENGINES: dict[str, list[AppExecutionEngine]] = {
    "android": [AppExecutionEngine.ADB, AppExecutionEngine.APPIUM],
    "ios": [AppExecutionEngine.APPIUM],
    "harmonyos": [
        AppExecutionEngine.HDC,
        AppExecutionEngine.HYPIUM,
        AppExecutionEngine.APPIUM,
    ],
}


def parse_device_extra(device: Any) -> dict[str, Any]:
    raw = getattr(device, "extra_config", None)
    if not raw:
        return {}
    if isinstance(raw, dict):
        return raw
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else {}
    except (json.JSONDecodeError, TypeError):
        return {}


def resolve_execution_engine(
    *,
    platform: str,
    requested: str | None = None,
    device: Any | None = None,
) -> AppExecutionEngine:
    """解析本次执行使用的引擎：请求参数 > 设备扩展配置 > 平台默认。"""
    extra = parse_device_extra(device) if device is not None else {}
    candidate = (requested or extra.get("executionEngine") or extra.get("execution_engine") or "").strip().lower()
    if candidate:
        try:
            engine = AppExecutionEngine(candidate)
        except ValueError:
            engine = PLATFORM_DEFAULT_ENGINE.get(platform, AppExecutionEngine.ADB)
    else:
        engine = PLATFORM_DEFAULT_ENGINE.get(platform, AppExecutionEngine.ADB)

    allowed = PLATFORM_ALLOWED_ENGINES.get(platform, [AppExecutionEngine.ADB])
    if engine not in allowed:
        engine = allowed[0]
    return engine


def engine_label(engine: AppExecutionEngine | str) -> str:
    labels = {
        AppExecutionEngine.ADB: "ADB / Agent",
        AppExecutionEngine.APPIUM: "Appium",
        AppExecutionEngine.HYPIUM: "Hypium",
        AppExecutionEngine.HDC: "HDC",
    }
    try:
        key = AppExecutionEngine(str(engine))
    except ValueError:
        return str(engine)
    return labels.get(key, str(engine))
