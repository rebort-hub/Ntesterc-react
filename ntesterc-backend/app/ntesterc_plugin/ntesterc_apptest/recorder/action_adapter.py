# -*- coding: utf-8 -*-
# @author: ntesterc
"""云真机操控事件 → 录制步骤。"""

from __future__ import annotations

from typing import Any


def _swipe_direction(x1: int, y1: int, x2: int, y2: int) -> str:
    dx = x2 - x1
    dy = y2 - y1
    if abs(dx) >= abs(dy):
        return "right" if dx > 0 else "left"
    return "down" if dy > 0 else "up"


def control_event_to_recorder_step(raw: dict[str, Any]) -> dict[str, Any] | None:
    action = str(raw.get("action") or "").lower()
    meta = raw.get("meta") if isinstance(raw.get("meta"), dict) else {}
    name = str(meta.get("name") or "").strip()

    if action == "tap":
        x, y = raw.get("x"), raw.get("y")
        locator_type = raw.get("locator_type")
        locator_value = raw.get("locator_value")
        if locator_type and locator_value:
            return {
                "action": "tap",
                "locator": {"locator_type": locator_type, "locator_value": locator_value},
                "value": None,
                "meta": {"source": "device_mirror", "name": name or "点击"},
            }
        if x is None or y is None:
            return None
        return {
            "action": "tap",
            "locator": {"locator_type": "coordinates", "x": int(x), "y": int(y)},
            "value": None,
            "meta": {"source": "device_mirror", "name": name or f"点击 ({x},{y})"},
        }

    if action == "swipe":
        x1, y1, x2, y2 = raw.get("x"), raw.get("y"), raw.get("x2"), raw.get("y2")
        if x1 is None or y1 is None or x2 is None or y2 is None:
            direction = str(raw.get("direction") or "up")
            distance = int(raw.get("distance") or 500)
            return {
                "action": "swipe",
                "locator": {"direction": direction, "distance": distance},
                "value": None,
                "meta": {"source": "device_mirror", "name": name or f"滑动 {direction}"},
            }
        direction = _swipe_direction(int(x1), int(y1), int(x2), int(y2))
        distance = max(abs(int(x2) - int(x1)), abs(int(y2) - int(y1)))
        return {
            "action": "swipe",
            "locator": {"direction": direction, "distance": distance, "x1": x1, "y1": y1, "x2": x2, "y2": y2},
            "value": None,
            "meta": {"source": "device_mirror", "name": name or f"滑动 {direction}"},
        }

    if action in {"text", "input"}:
        text = str(raw.get("text") or raw.get("value") or "")
        locator = {}
        if raw.get("locator_type"):
            locator = {
                "locator_type": raw.get("locator_type"),
                "locator_value": raw.get("locator_value") or "",
            }
        if raw.get("x") is not None:
            locator.update({"x": raw.get("x"), "y": raw.get("y")})
        return {
            "action": "input",
            "locator": locator,
            "value": text,
            "meta": {"source": "device_mirror", "name": name or "输入文本"},
        }

    if action == "key":
        code = str(raw.get("key_code") or raw.get("keyCode") or raw.get("code") or "")
        key_map = {"3": "home", "4": "back", "187": "recent_task", "66": "keyevent"}
        mapped = key_map.get(code)
        if mapped == "home":
            return {"action": "home", "locator": {}, "value": None, "meta": {"source": "device_mirror", "name": "回到桌面"}}
        if mapped == "back":
            return {"action": "back", "locator": {}, "value": None, "meta": {"source": "device_mirror", "name": "返回键"}}
        if mapped == "recent_task":
            return {"action": "recent_task", "locator": {}, "value": None, "meta": {"source": "device_mirror", "name": "进入后台"}}
        return {
            "action": "keyevent",
            "locator": {},
            "value": code,
            "meta": {"source": "device_mirror", "name": name or f"按键 {code}"},
        }

    if action == "home":
        return {"action": "home", "locator": {}, "value": None, "meta": {"source": "device_mirror", "name": "回到桌面"}}
    if action == "back":
        return {"action": "back", "locator": {}, "value": None, "meta": {"source": "device_mirror", "name": "返回键"}}
    if action in {"recent", "recent_task"}:
        return {"action": "recent_task", "locator": {}, "value": None, "meta": {"source": "device_mirror", "name": "进入后台"}}

    if action in {"launch_app", "launch"}:
        pkg = str(raw.get("package_name") or raw.get("packageName") or raw.get("package") or "")
        if not pkg:
            return None
        return {
            "action": "launch_app",
            "locator": {},
            "value": pkg,
            "package_name": pkg,
            "meta": {"source": "device_mirror", "name": name or f"启动 {pkg}"},
        }

    if action == "screenshot":
        return {"action": "screenshot", "locator": {}, "value": None, "meta": {"source": "device_mirror", "name": "截图"}}

    if action in {"wait", "sleep"}:
        seconds = raw.get("seconds") or (int(raw.get("duration") or 1000) / 1000)
        return {
            "action": "wait",
            "locator": {"wait_mode": "seconds", "seconds": float(seconds)},
            "value": str(seconds),
            "meta": {"source": "device_mirror", "name": name or f"等待 {seconds}s"},
        }

    if action == "long_press":
        duration = int(raw.get("duration") or 2000)
        locator: dict[str, Any] = {}
        if raw.get("locator_type"):
            locator = {"locator_type": raw.get("locator_type"), "locator_value": raw.get("locator_value")}
        elif raw.get("x") is not None:
            locator = {"locator_type": "coordinates", "x": raw.get("x"), "y": raw.get("y")}
        return {
            "action": "long_press",
            "locator": {**locator, "duration": duration},
            "value": None,
            "meta": {"source": "device_mirror", "name": name or "长按"},
        }

    return None


def raw_actions_to_recorder_steps(actions: list[dict[str, Any]]) -> list[dict[str, Any]]:
    steps: list[dict[str, Any]] = []
    for raw in actions:
        step = control_event_to_recorder_step(raw)
        if step:
            steps.append(step)
    return steps
