# -*- coding: utf-8 -*-
# @author: ntesterc
"""Hypium 步骤执行器（本机 hypium 或远程 Hypium HTTP 网关）。"""

from __future__ import annotations

import asyncio
import time
from collections.abc import Awaitable, Callable
from typing import Any

from app.ntesterc_core.ntesterc_exceptions import CustomException

from .driver_transport import AppDriverTransport, resolve_driver_transport, resolve_hypium_gateway_url
from .execution_engines import parse_device_extra
from .step_catalog import resolve_action, step_log_meta


class HypiumStepRunner:
    def __init__(self, device: Any, package_name: str | None) -> None:
        self._device = device
        self._package_name = package_name
        self._variables: dict[str, Any] = {}

    def _connect_driver(self):
        extra = parse_device_extra(self._device)
        transport = resolve_driver_transport(extra, engine="hypium")
        if transport == AppDriverTransport.HYPIUM_GATEWAY:
            gateway = resolve_hypium_gateway_url(extra)
            if not gateway:
                raise CustomException(msg="已选择 Hypium 网关模式，请配置 hypiumServer 地址")
            raise CustomException(
                msg="Hypium 网关执行需对接网关 API，当前请在本机 Agent 节点使用 hypium 本地模式，或选用 HDC 引擎"
            )
        try:
            from hypium import UiDriver
        except ImportError:
            raise CustomException(msg="未安装 hypium，请在设备所在执行节点安装: pip install hypium")
        return UiDriver.connect()

    def _run_sync(self, steps: list[dict[str, Any]]) -> dict[str, Any]:
        driver = self._connect_driver()
        logs: list[dict[str, Any]] = []
        ok = True
        try:
            for idx, step in enumerate(steps):
                action = resolve_action(str(step.get("action") or ""))
                entry: dict[str, Any] = {"index": idx, "action": action, "ok": True, **step_log_meta(step)}
                try:
                    entry["detail"] = self._execute_sync(driver, action, step)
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
            try:
                driver.close()
            except Exception:
                pass

        return {
            "ok": ok,
            "steps": logs,
            "total": len(steps),
            "passed": sum(1 for x in logs if x.get("ok")),
            "failed": sum(1 for x in logs if not x.get("ok")),
            "variables": self._variables,
        }

    def _execute_sync(self, driver: Any, action: str, step: dict[str, Any]) -> str:
        if action == "wait":
            mode = step.get("wait_mode") or "seconds"
            if mode == "seconds":
                seconds = float(step.get("seconds") or (step.get("ms", 1000) / 1000))
                time.sleep(seconds)
                return f"等待 {seconds}s"
            timeout = int(step.get("timeout") or 10)
            locator_value = str(step.get("locator_value") or "")
            deadline = time.monotonic() + timeout
            while time.monotonic() < deadline:
                if self._element_exists(driver, step):
                    return f"元素出现: {locator_value}"
                time.sleep(0.5)
            raise ValueError(f"等待超时: {locator_value}")

        if action == "tap":
            x, y = self._resolve_point(driver, step)
            self._tap(driver, x, y)
            return f"点击 ({x},{y})"

        if action == "long_press":
            x, y = self._resolve_point(driver, step)
            duration = int(step.get("duration") or 2000)
            if hasattr(driver, "long_click"):
                driver.long_click(x, y, duration)
            else:
                self._tap(driver, x, y)
                time.sleep(duration / 1000)
            return f"长按 ({x},{y})"

        if action == "input":
            text = str(step.get("value") or "")
            if hasattr(driver, "input_text"):
                driver.input_text(text)
            elif hasattr(driver, "type"):
                driver.type(text)
            else:
                raise ValueError("当前 Hypium 驱动不支持 input")
            return f"输入: {text}"

        if action == "swipe" or action == "scroll":
            direction = str(step.get("direction") or "up")
            if hasattr(driver, "swipe"):
                driver.swipe(direction)
                return f"滑动 {direction}"
            raise ValueError("当前 Hypium 驱动不支持 swipe")

        if action == "back":
            if hasattr(driver, "press_back"):
                driver.press_back()
            elif hasattr(driver, "back"):
                driver.back()
            else:
                raise ValueError("当前 Hypium 驱动不支持 back")
            return "返回键"

        if action == "home":
            if hasattr(driver, "press_home"):
                driver.press_home()
            else:
                raise ValueError("当前 Hypium 驱动不支持 home")
            return "回到桌面"

        if action == "launch_app":
            pkg = step.get("package") or self._package_name
            if not pkg:
                raise ValueError("launch_app 需要 package")
            if hasattr(driver, "start_app"):
                driver.start_app(str(pkg))
            else:
                raise ValueError("当前 Hypium 驱动不支持 launch_app")
            return f"启动 {pkg}"

        if action == "find_element":
            exists = self._element_exists(driver, step)
            if not exists:
                raise ValueError("未找到元素")
            save_to = step.get("save_to")
            if save_to:
                self._variables[str(save_to)] = True
            return "查找元素: 找到"

        if action == "assert":
            exists = self._element_exists(driver, step)
            assert_type = str(step.get("assert_type") or "element_exists")
            if assert_type == "element_exists":
                if not exists:
                    raise ValueError("元素存在断言失败")
                return "元素存在断言: 通过"
            raise ValueError(f"Hypium 暂不支持断言类型: {assert_type}")

        raise ValueError(f"Hypium 引擎暂不支持步骤: {action}")

    @staticmethod
    def _element_exists(driver: Any, step: dict[str, Any]) -> bool:
        locator_value = str(step.get("locator_value") or "")
        if not locator_value:
            return False
        if hasattr(driver, "find_component"):
            return driver.find_component(locator_value) is not None
        if hasattr(driver, "find_element"):
            return driver.find_element(locator_value) is not None
        return False

    def _resolve_point(self, driver: Any, step: dict[str, Any]) -> tuple[int, int]:
        if step.get("x") is not None and step.get("y") is not None:
            return int(step["x"]), int(step["y"])
        locator_value = str(step.get("locator_value") or "")
        if locator_value and hasattr(driver, "find_component"):
            comp = driver.find_component(locator_value)
            if comp and hasattr(comp, "center"):
                c = comp.center()
                return int(c[0]), int(c[1])
        raise ValueError("tap 需要坐标或可查找到的元素")

    @staticmethod
    def _tap(driver: Any, x: int, y: int) -> None:
        if hasattr(driver, "click"):
            driver.click(x, y)
        elif hasattr(driver, "touch"):
            driver.touch((x, y))
        else:
            raise ValueError("当前 Hypium 驱动不支持点击")

    async def run_steps(
        self,
        *,
        platform: str,
        udid: str,
        package_name: str | None,
        steps: list[dict[str, Any]],
        on_step: Callable[[int, int, dict[str, Any]], Awaitable[None]] | None = None,
    ) -> dict[str, Any]:
        if platform != "harmonyos":
            raise CustomException(msg="Hypium 引擎仅支持鸿蒙平台")
        result = await asyncio.to_thread(self._run_sync, steps)
        if on_step is not None:
            total = len(steps)
            for i, entry in enumerate(result.get("steps") or []):
                await on_step(i + 1, total, entry)
        return result
