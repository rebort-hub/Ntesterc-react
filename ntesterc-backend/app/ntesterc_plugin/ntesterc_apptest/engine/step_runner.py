# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import asyncio
import base64
import json
import re
import time
from collections.abc import Awaitable, Callable
from typing import Any

from app.ntesterc_core.ntesterc_logging import log

from .step_catalog import resolve_action, step_log_meta
from .uiautomator_helper import element_exists_in_dump, find_element_in_dump


class AppStepRunner:
    """APP 步骤执行器 — 基于设备 Shell（ADB / HDC / Agent 转发）。"""

    def __init__(
        self,
        shell_hook: Callable[..., Awaitable[dict[str, Any]]] | None = None,
        *,
        platform_scope: str = "android",
    ) -> None:
        self._screen_size: tuple[int, int] | None = None
        self._variables: dict[str, Any] = {}
        self._shell_hook = shell_hook
        self._platform_scope = platform_scope

    async def run_steps(
        self,
        *,
        platform: str,
        udid: str,
        package_name: str | None,
        steps: list[dict[str, Any]],
        on_step: Callable[[int, int, dict[str, Any]], Awaitable[None]] | None = None,
    ) -> dict[str, Any]:
        if platform != self._platform_scope:
            return {
                "ok": False,
                "message": f"当前执行器仅支持平台 {self._platform_scope}，实际为 {platform}",
                "steps": [],
            }

        self._screen_size = None
        self._variables = {}
        logs: list[dict[str, Any]] = []
        ok = True
        for idx, step in enumerate(steps):
            action = resolve_action(str(step.get("action") or ""))
            entry: dict[str, Any] = {"index": idx, "action": action, "ok": True, **step_log_meta(step)}
            try:
                result = await self._execute_action(udid, action, step, package_name)
                entry.update(result)
                if not result.get("ok", True):
                    ok = False
                    entry["ok"] = False
                    logs.append(entry)
                    if step.get("fail_continue") is not True:
                        break
                    continue
            except Exception as exc:
                ok = False
                entry["ok"] = False
                entry["error"] = str(exc)
                logs.append(entry)
                if step.get("fail_continue") is not True:
                    break
                continue
            logs.append(entry)
            if on_step is not None:
                await on_step(len(logs), len(steps), entry)

        return {
            "ok": ok,
            "steps": logs,
            "total": len(steps),
            "passed": sum(1 for x in logs if x.get("ok")),
            "failed": sum(1 for x in logs if not x.get("ok")),
            "variables": self._variables,
        }

    async def _execute_action(
        self,
        udid: str,
        action: str,
        step: dict[str, Any],
        package_name: str | None,
    ) -> dict[str, Any]:
        handlers = {
            "launch_app": lambda: self._do_launch_app(udid, step, package_name),
            "wait": lambda: self._do_wait(udid, step),
            "tap": lambda: self._do_tap(udid, step),
            "input": lambda: self._do_input(udid, step),
            "swipe": lambda: self._do_swipe(udid, step),
            "scroll": lambda: self._do_scroll(udid, step),
            "find_element": lambda: self._do_find_element(udid, step),
            "assert": lambda: self._do_assert(udid, step),
            "screenshot": lambda: self._do_screenshot(udid, step),
            "back": lambda: self._do_back(udid),
            "home": lambda: self._do_home(udid),
            "recent_task": lambda: self._do_recent_task(udid),
            "long_press": lambda: self._do_long_press(udid, step),
            "hide_keyboard": lambda: self._do_hide_keyboard(udid),
            "get_text": lambda: self._do_get_text(udid, step),
            "install_app": lambda: self._do_install_app(udid, step),
            "keyevent": lambda: self._do_keyevent(udid, step),
            "shell": lambda: self._do_shell(udid, step),
        }
        handler = handlers.get(action)
        if not handler:
            raise ValueError(f"未知步骤 action: {action}")
        return await handler()

    async def _do_launch_app(
        self, udid: str, step: dict[str, Any], package_name: str | None
    ) -> dict[str, Any]:
        pkg = step.get("package") or package_name
        if not pkg:
            raise ValueError("launch_app 需要 package")
        activity = step.get("activity")
        if activity:
            intent = f"{pkg}/{activity}"
            result = await self._device_shell(udid, "am", "start", "-n", intent)
        else:
            result = await self._device_shell(
                udid,
                "monkey",
                "-p",
                str(pkg),
                "-c",
                "android.intent.category.LAUNCHER",
                "1",
            )
        return {"ok": result.get("ok", False), "result": result, "detail": f"启动 {pkg}"}

    async def _do_wait(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        mode = step.get("wait_mode") or "seconds"
        if mode == "seconds":
            seconds = float(step.get("seconds") or (step.get("ms", 1000) / 1000))
            await asyncio.sleep(seconds)
            return {"ok": True, "detail": f"等待 {seconds}s"}
        locator_type = str(step.get("locator_type") or "id")
        locator_value = str(step.get("locator_value") or "")
        timeout = int(step.get("timeout") or 10)
        deadline = time.monotonic() + timeout
        while time.monotonic() < deadline:
            dump = await self._uiautomator_dump(udid)
            exists = element_exists_in_dump(dump, locator_type, locator_value)
            if mode == "appear" and exists:
                return {"ok": True, "detail": f"元素出现: {locator_value}"}
            if mode == "disappear" and not exists:
                return {"ok": True, "detail": f"元素消失: {locator_value}"}
            await asyncio.sleep(0.5)
        raise ValueError(f"等待超时: {locator_value}")

    async def _resolve_point(self, udid: str, step: dict[str, Any]) -> tuple[int, int]:
        if step.get("x") is not None and step.get("y") is not None and not step.get("locator_value"):
            return int(step["x"]), int(step["y"])
        locator_type = str(step.get("locator_type") or "")
        locator_value = str(step.get("locator_value") or "")
        if locator_type == "coordinates" and step.get("x") is not None:
            return int(step.get("x", 0)), int(step.get("y", 0))
        if locator_type and locator_value:
            dump = await self._uiautomator_dump(udid)
            found = find_element_in_dump(dump, locator_type, locator_value)
            if not found:
                raise ValueError(f"未找到元素: {locator_type}={locator_value}")
            return int(found["x"]), int(found["y"])
        if step.get("x") is not None:
            return int(step.get("x", 0)), int(step.get("y", 0))
        raise ValueError("tap 需要坐标或元素定位")

    async def _do_tap(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        x, y = await self._resolve_point(udid, step)
        result = await self._device_shell(udid, "input", "tap", str(x), str(y))
        return {"ok": result.get("ok", False), "result": result, "detail": f"点击 ({x},{y})"}

    async def _do_input(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        text = str(step.get("value") or "")
        if step.get("locator_type") or step.get("locator_value") or step.get("x") is not None:
            x, y = await self._resolve_point(udid, step)
            await self._device_shell(udid, "input", "tap", str(x), str(y))
            await asyncio.sleep(0.2)
        escaped = text.replace(" ", "%s")
        result = await self._device_shell(udid, "input", "text", escaped)
        return {"ok": result.get("ok", False), "result": result, "detail": f"输入: {text}"}

    async def _screen_center(self, udid: str) -> tuple[int, int, int, int]:
        w, h = await self._get_screen_size(udid)
        return w // 2, h // 2, w, h

    async def _do_swipe(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        direction = str(step.get("direction") or "up")
        distance = int(step.get("distance") or 500)
        cx, cy, _, _ = await self._screen_center(udid)
        coords = {
            "up": (cx, cy + distance // 2, cx, cy - distance // 2),
            "down": (cx, cy - distance // 2, cx, cy + distance // 2),
            "left": (cx + distance // 2, cy, cx - distance // 2, cy),
            "right": (cx - distance // 2, cy, cx + distance // 2, cy),
        }
        x1, y1, x2, y2 = coords.get(direction, coords["up"])
        result = await self._device_shell(udid, "input", "swipe", str(x1), str(y1), str(x2), str(y2), "800")
        return {"ok": result.get("ok", False), "result": result, "detail": f"滑动 {direction}"}

    async def _do_scroll(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        return await self._do_swipe(udid, step)

    async def _do_find_element(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        locator_type = str(step.get("locator_type") or "id")
        locator_value = str(step.get("locator_value") or "")
        dump = await self._uiautomator_dump(udid)
        found = find_element_in_dump(dump, locator_type, locator_value)
        ok = found is not None
        save_to = step.get("save_to")
        if ok and save_to:
            self._variables[str(save_to)] = found
        return {
            "ok": ok,
            "detail": f"查找元素: {'找到' if ok else '未找到'}",
            "element": found,
        }

    async def _do_assert(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        assert_type = str(step.get("assert_type") or "element_exists")
        locator_type = str(step.get("locator_type") or "id")
        locator_value = str(step.get("locator_value") or "")
        dump = await self._uiautomator_dump(udid)
        found = find_element_in_dump(dump, locator_type, locator_value)
        if assert_type == "element_exists":
            ok = found is not None
            return {"ok": ok, "detail": f"元素存在断言: {'通过' if ok else '失败'}"}
        if not found:
            return {"ok": False, "detail": "断言失败: 元素不存在"}
        actual = str(found.get("text") or "")
        expected = str(step.get("expected") or "")
        if assert_type == "text_equals":
            ok = actual == expected
            return {"ok": ok, "detail": f'文本等于: 期望="{expected}" 实际="{actual}"'}
        if assert_type == "text_contains":
            ok = expected in actual
            return {"ok": ok, "detail": f'文本包含: 期望包含="{expected}" 实际="{actual}"'}
        return {"ok": False, "detail": f"不支持的断言类型: {assert_type}"}

    async def _do_screenshot(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        if self._shell_hook is not None:
            return {"ok": False, "detail": "远程 Shell 模式下截图请使用设备云预览"}
        proc = await asyncio.create_subprocess_exec(
            "adb",
            "-s",
            udid,
            "exec-out",
            "screencap",
            "-p",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate()
        if proc.returncode != 0:
            err = stderr.decode("utf-8", errors="ignore")
            return {"ok": False, "detail": err or "截图失败"}
        b64 = base64.b64encode(stdout).decode("ascii")
        save_to = step.get("save_to_var")
        if save_to:
            self._variables[str(save_to)] = b64
        return {"ok": True, "detail": "截图已保存", "screenshot": b64[:120] + "..."}

    async def _do_back(self, udid: str) -> dict[str, Any]:
        result = await self._device_shell(udid, "input", "keyevent", "4")
        return {"ok": result.get("ok", False), "result": result, "detail": "返回键"}

    async def _do_home(self, udid: str) -> dict[str, Any]:
        result = await self._device_shell(udid, "input", "keyevent", "3")
        return {"ok": result.get("ok", False), "result": result, "detail": "回到桌面"}

    async def _do_recent_task(self, udid: str) -> dict[str, Any]:
        result = await self._device_shell(udid, "input", "keyevent", "187")
        return {"ok": result.get("ok", False), "result": result, "detail": "进入后台"}

    async def _do_long_press(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        x, y = await self._resolve_point(udid, step)
        duration = int(step.get("duration") or 2000)
        result = await self._device_shell(
            udid, "input", "swipe", str(x), str(y), str(x), str(y), str(duration)
        )
        return {"ok": result.get("ok", False), "result": result, "detail": f"长按 {duration}ms"}

    async def _do_hide_keyboard(self, udid: str) -> dict[str, Any]:
        result = await self._device_shell(udid, "input", "keyevent", "111")
        return {"ok": result.get("ok", False), "result": result, "detail": "隐藏键盘"}

    async def _do_get_text(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        locator_type = str(step.get("locator_type") or "id")
        locator_value = str(step.get("locator_value") or "")
        dump = await self._uiautomator_dump(udid)
        found = find_element_in_dump(dump, locator_type, locator_value)
        if not found:
            return {"ok": False, "detail": "获取文本失败: 元素不存在"}
        text = str(found.get("text") or "")
        save_to = step.get("save_to_var")
        if save_to:
            self._variables[str(save_to)] = text
        return {"ok": True, "detail": f"获取文本: {text}", "value": text}

    async def _do_install_app(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        app_path = str(step.get("app_path") or "")
        if not app_path:
            raise ValueError("install_app 需要 app_path")
        proc = await asyncio.create_subprocess_exec(
            "adb",
            "-s",
            udid,
            "install",
            "-r",
            app_path,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate()
        out = stdout.decode("utf-8", errors="ignore")
        err = stderr.decode("utf-8", errors="ignore")
        ok = proc.returncode == 0 and "Success" in out
        return {"ok": ok, "detail": out or err, "stdout": out, "stderr": err}

    async def _do_keyevent(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        code = str(step.get("code") or "4")
        result = await self._device_shell(udid, "input", "keyevent", code)
        return {"ok": result.get("ok", False), "result": result, "detail": f"按键 {code}"}

    async def _do_shell(self, udid: str, step: dict[str, Any]) -> dict[str, Any]:
        cmd = step.get("command")
        if not cmd:
            raise ValueError("shell 需要 command")
        parts = str(cmd).split()
        result = await self._device_shell(udid, *parts)
        return {"ok": result.get("ok", False), "result": result, "detail": "shell"}

    async def _get_screen_size(self, udid: str) -> tuple[int, int]:
        if self._screen_size:
            return self._screen_size
        result = await self._device_shell(udid, "wm", "size")
        stdout = str(result.get("stdout") or "")
        match = re.search(r"(\d+)x(\d+)", stdout)
        if match:
            self._screen_size = (int(match.group(1)), int(match.group(2)))
        else:
            self._screen_size = (1080, 1920)
        return self._screen_size

    async def dump_ui_tree(self, udid: str) -> str:
        return await self._uiautomator_dump(udid)

    async def _uiautomator_dump(self, udid: str) -> str:
        await self._device_shell(udid, "uiautomator", "dump", "/sdcard/window_dump.xml")
        cat = await self._device_shell(udid, "cat", "/sdcard/window_dump.xml")
        return str(cat.get("stdout") or "")

    async def _device_shell(self, udid: str, *args: str) -> dict[str, Any]:
        if self._shell_hook is not None:
            return await self._shell_hook(*args)
        proc = await asyncio.create_subprocess_exec(
            "adb",
            "-s",
            udid,
            "shell",
            *args,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate()
        out = stdout.decode("utf-8", errors="ignore")
        err = stderr.decode("utf-8", errors="ignore")
        if proc.returncode != 0:
            log.warning(f"adb shell failed: {err or out}")
            return {"ok": False, "stdout": out, "stderr": err, "exit_code": proc.returncode}
        return {"ok": True, "stdout": out, "stderr": err, "exit_code": proc.returncode}

    @staticmethod
    def parse_steps(steps_json: str | None) -> list[dict[str, Any]]:
        if not steps_json:
            return []
        try:
            data = json.loads(steps_json)
            if not isinstance(data, list):
                return []
            return [
                {**item, "action": resolve_action(str(item.get("action") or ""))}
                for item in data
                if isinstance(item, dict)
            ]
        except json.JSONDecodeError:
            return []
