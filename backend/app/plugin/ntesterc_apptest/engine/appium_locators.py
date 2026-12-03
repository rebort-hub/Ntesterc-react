# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

from typing import Any


def find_element_sync(driver: Any, step: dict[str, Any], platform: str) -> Any:
    from appium.webdriver.common.appiumby import AppiumBy
    from selenium.webdriver.support.ui import WebDriverWait
    from selenium.webdriver.support import expected_conditions as ec

    locator_type = str(step.get("locator_type") or "id")
    locator_value = str(step.get("locator_value") or "")
    timeout = int(step.get("timeout") or 10)
    if not locator_value and step.get("x") is not None:
        return None

    by, value = _to_appium_by(locator_type, locator_value, platform)
    wait = WebDriverWait(driver, timeout)
    return wait.until(ec.presence_of_element_located((by, value)))


def _to_appium_by(locator_type: str, locator_value: str, platform: str) -> tuple[Any, str]:
    from appium.webdriver.common.appiumby import AppiumBy

    lt = locator_type.lower()
    if lt in ("id", "resource_id"):
        return AppiumBy.ID, locator_value
    if lt in ("accessibility_id", "content-desc", "content_desc"):
        return AppiumBy.ACCESSIBILITY_ID, locator_value
    if lt == "class_name":
        return AppiumBy.CLASS_NAME, locator_value
    if lt == "xpath":
        return AppiumBy.XPATH, locator_value
    if lt == "text" and platform == "android":
        return AppiumBy.ANDROID_UIAUTOMATOR, f'new UiSelector().text("{locator_value}")'
    if lt == "text" and platform == "ios":
        return AppiumBy.IOS_PREDICATE, f'label == "{locator_value}"'
    return AppiumBy.ID, locator_value


def element_center(el: Any) -> tuple[int, int]:
    loc = el.location
    size = el.size
    return int(loc["x"] + size["width"] / 2), int(loc["y"] + size["height"] / 2)
