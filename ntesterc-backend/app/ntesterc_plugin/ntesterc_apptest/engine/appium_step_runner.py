# -*- coding: utf-8 -*-
# @author: ntesterc
"""Appium 步骤执行器（远程 Appium Server / 企业内网节点）。"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable
from typing import Any

from app.ntesterc_core.ntesterc_exceptions import CustomException

from .appium_locators import element_center, find_element_sync
from .driver_transport import resolve_appium_server_url
from .execution_engines import parse_device_extra
from .step_catalog import resolve_action, step_log_meta


class AppiumStepRunner:
    def __init__(self, device: Any, package_name: str | None) -> None:
        self._device = device
        self._package_name = package_name
        self._variables: dict[str, Any] = {}

    def _build_driver(self, platform: str, udid: str):
        try:
            from appium import webdriver
        except ImportError:
            raise CustomException(msg="未安装 Appium-Python-Client，请在执行环境执行: pip install Appium-Python-Client")

        extra = parse_device_extra(self._device)
        server = resolve_appium_server_url(self._device, extra)
        pkg = self._package_name or extra.get("appPackage") or extra.get("app_package")
        activity = extra.get("appActivity") or extra.get("app_activity")

        if platform == "android":
            from appium.options.android import UiAutomator2Options

            options = UiAutomator2Options()
            options.platform_name = "Android"
            options.udid = udid
            options.automation_name = "UiAutomator2"
            options.no_reset = True
            if pkg:
                options.app_package = str(pkg)
            if activity:
                options.app_activity = str(activity)
        elif platform == "ios":
            from appium.options.ios import XCUITestOptions

            options = XCUITestOptions()
            options.platform_name = "iOS"
            options.udid = udid
            options.automation_name = "XCUITest"
            options.no_reset = True
            bundle = extra.get("bundleId") or extra.get("bundle_id") or pkg
            if bundle:
                options.bundle_id = str(bundle)
        elif platform == "harmonyos":
            from appium.options.android import UiAutomator2Options

            options = UiAutomator2Options()
            options.platform_name = "Android"
            options.udid = udid
            options.automation_name = "UiAutomator2"
            options.no_reset = True
        else:
            raise CustomException(msg=f"Appium 引擎不支持平台: {platform}")

        caps = extra.get("appiumCapabilities") or extra.get("appium_capabilities")
        if isinstance(caps, dict):
            for key, val in caps.items():
                options.set_capability(str(key), val)

        return webdriver.Remote(server, options=options)

    def _run_sync(self, steps: list[dict[str, Any]], platform: str, udid: str) -> dict[str, Any]:
        driver = self._build_driver(platform, udid)
        extra = parse_device_extra(self._device)
        pkg = self._package_name or extra.get("appPackage") or extra.get("app_package")
        logs: list[dict[str, Any]] = []
        ok = True
        try:
            for idx, step in enumerate(steps):
                action = resolve_action(str(step.get("action") or ""))
                entry: dict[str, Any] = {"index": idx, "action": action, "ok": True, **step_log_meta(step)}
                try:
                    detail = self._execute_sync(driver, action, step, platform, pkg)
                    entry["detail"] = detail
                except Exception as exc:
                    ok = False
                    entry["ok"] = False
                    entry["error"] = str(exc)
                    logs.append(entry)
                    if step.get("fail_continue") is not True:
                        break
                    continue
                logs.append(entry)
        finally:
            driver.quit()

        return {
            "ok": ok,
            "steps": logs,
            "total": len(steps),
            "passed": sum(1 for x in logs if x.get("ok")),
            "failed": sum(1 for x in logs if not x.get("ok")),
            "variables": self._variables,
        }

    def _resolve_point(self, driver: Any, step: dict[str, Any], platform: str) -> tuple[int, int]:
        if step.get("x") is not None and step.get("y") is not None and not step.get("locator_value"):
            return int(step["x"]), int(step["y"])
        if step.get("locator_type") and step.get("locator_value"):
            el = find_element_sync(driver, step, platform)
            return element_center(el)
        if step.get("x") is not None:
            return int(step.get("x", 0)), int(step.get("y", 0))
        raise ValueError("tap 需要坐标或元素定位")

    def _execute_sync(
        self,
        driver: Any,
        action: str,
        step: dict[str, Any],
        platform: str,
        package_name: str | None,
    ) -> str:
        if action == "wait":
            mode = step.get("wait_mode") or "seconds"
            if mode == "seconds":
                seconds = float(step.get("seconds") or (step.get("ms", 1000) / 1000))
                time.sleep(seconds)
                return f"等待 {seconds}s"
            find_element_sync(driver, {**step, "wait_mode": "appear"}, platform)
            return "等待元素出现"

        if action == "tap":
            x, y = self._resolve_point(driver, step, platform)
            driver.tap([(x, y)])
            return f"点击 ({x},{y})"

        if action == "long_press":
            x, y = self._resolve_point(driver, step, platform)
            duration = int(step.get("duration") or 2000)
            driver.tap([(x, y)], duration)
            return f"长按 ({x},{y}) {duration}ms"

        if action == "input":
            text = str(step.get("value") or "")
            if step.get("locator_type") or step.get("locator_value"):
                el = find_element_sync(driver, step, platform)
                el.clear()
                el.send_keys(text)
            else:
                driver.execute_script("mobile: type", {"text": text})
            return f"输入: {text}"

        if action == "swipe" or action == "scroll":
            direction = str(step.get("direction") or "up")
            size = driver.get_window_size()
            w, h = int(size["width"]), int(size["height"])
            cx, cy = w // 2, h // 2
            dist = int(step.get("distance") or 500)
            coords = {
                "up": (cx, cy + dist // 2, cx, cy - dist // 2),
                "down": (cx, cy - dist // 2, cx, cy + dist // 2),
                "left": (cx + dist // 2, cy, cx - dist // 2, cy),
                "right": (cx - dist // 2, cy, cx + dist // 2, cy),
            }
            x1, y1, x2, y2 = coords.get(direction, coords["up"])
            driver.swipe(x1, y1, x2, y2, 800)
            return f"滑动 {direction}"

        if action == "find_element":
            el = find_element_sync(driver, step, platform)
            found = {"text": el.text, "location": el.location, "size": el.size}
            save_to = step.get("save_to")
            if save_to:
                self._variables[str(save_to)] = found
            return "查找元素: 找到"

        if action == "assert":
            assert_type = str(step.get("assert_type") or "element_exists")
            el = find_element_sync(driver, step, platform)
            if assert_type == "element_exists":
                return "元素存在断言: 通过"
            actual = str(el.text or "")
            expected = str(step.get("expected") or "")
            if assert_type == "text_equals":
                ok = actual == expected
                if not ok:
                    raise ValueError(f'文本等于失败: 期望="{expected}" 实际="{actual}"')
                return "文本等于: 通过"
            if assert_type == "text_contains":
                if expected not in actual:
                    raise ValueError(f'文本包含失败: 期望包含="{expected}" 实际="{actual}"')
                return "文本包含: 通过"
            raise ValueError(f"不支持的断言: {assert_type}")

        if action == "screenshot":
            b64 = driver.get_screenshot_as_base64()
            save_to = step.get("save_to_var")
            if save_to:
                self._variables[str(save_to)] = b64
            return "截图已保存"

        if action == "back":
            driver.back()
            return "返回键"

        if action == "home":
            driver.press_keycode(3)
            return "回到桌面"

        if action == "get_text":
            el = find_element_sync(driver, step, platform)
            text = str(el.text or "")
            save_to = step.get("save_to_var")
            if save_to:
                self._variables[str(save_to)] = text
            return f"获取文本: {text}"

        if action == "launch_app" and package_name:
            driver.activate_app(str(package_name))
            return f"启动 {package_name}"

        if action == "hide_keyboard":
            driver.hide_keyboard()
            return "隐藏键盘"

        raise ValueError(f"Appium 引擎暂不支持步骤: {action}")

    async def run_steps(
        self,
        *,
        platform: str,
        udid: str,
        package_name: str | None,
        steps: list[dict[str, Any]],
        on_step: Callable[[int, int, dict[str, Any]], Awaitable[None]] | None = None,
    ) -> dict[str, Any]:
        result = await asyncio.to_thread(self._run_sync, steps, platform, udid)
        if on_step is not None:
            total = len(steps)
            for i, entry in enumerate(result.get("steps") or []):
                await on_step(i + 1, total, entry)
        return result
