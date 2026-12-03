# -*- coding: utf-8 -*-
"""在 Playwright Page 上执行单条录制步骤"""

from __future__ import annotations

import asyncio
import base64
from typing import Any


def _selector_to_loc_action(selector: Any) -> dict[str, Any]:
    if not isinstance(selector, dict) or not selector:
        return {}
    by = str(selector.get("by") or "css").lower()
    role_name = selector.get("name") or selector.get("role_name")
    candidates = selector.get("candidates") if isinstance(selector.get("candidates"), list) else []
    if by == "role":
        role = str(selector.get("role") or selector.get("selector") or "button")
        return {
            "by": "role",
            "selector": role,
            "role_name": str(role_name or ""),
            "candidates": candidates,
        }
    sel = str(selector.get("selector") or selector.get("css") or "")
    return {"by": by, "selector": sel, "role_name": role_name, "candidates": candidates}


def _candidate_list(action: dict[str, Any]) -> list[dict[str, Any]]:
    cands: list[dict[str, Any]] = []
    seen: set[tuple[str, str, str]] = set()

    def add(by: Any, selector: Any, role_name: Any = None) -> None:
        by_s = str(by or "css").lower()
        sel_s = str(selector or "")
        if not sel_s and by_s != "role":
            return
        rn = str(role_name or "")
        key = (by_s, sel_s, rn)
        if key in seen:
            return
        seen.add(key)
        cands.append({"by": by_s, "selector": sel_s, "role_name": rn or None})

    add(action.get("by"), action.get("selector"), action.get("role_name"))
    for c in action.get("candidates") or []:
        if isinstance(c, dict):
            add(c.get("by"), c.get("selector"), c.get("role_name"))
    return cands


def _loc_detail(prefix: str, cand: dict[str, Any], healed: bool) -> str:
    loc = f"{cand['by']}={cand['selector']}"
    if cand.get("role_name"):
        loc += f"[{cand['role_name']}]"
    return f"{prefix} {loc}" + ("（自愈回退定位）" if healed else "")


def _find_locator(page: Any, by: str, selector: str, role_name: str | None = None) -> Any:
    by = (by or "css").lower()
    if by == "role":
        return page.get_by_role(selector, name=role_name) if role_name else page.get_by_role(selector)
    if by == "label":
        return page.get_by_label(selector)
    if by == "text":
        return page.get_by_text(selector)
    if by == "testid":
        return page.get_by_test_id(selector)
    if by == "placeholder":
        return page.get_by_placeholder(selector)
    if by == "id":
        return page.locator(f"#{selector}")
    if by == "name":
        return page.locator(f"[name='{selector}']")
    if by == "xpath":
        return page.locator(f"xpath={selector}")
    return page.locator(selector)


async def _wait_for_candidates(
    page: Any, loc_action: dict[str, Any], *, timeout: float = 15.0, state: str = "attached"
) -> tuple[Any, dict[str, Any], bool]:
    cands = _candidate_list(loc_action)
    if not cands:
        raise ValueError("缺少定位器")
    per = max(1.0, float(timeout) / max(1, len(cands)))
    last_err: Exception | None = None
    for i, c in enumerate(cands):
        try:
            loc = _find_locator(page, c["by"], c["selector"], c.get("role_name"))
            await loc.wait_for(state=state, timeout=int(per * 1000))
            return loc, c, i > 0
        except Exception as exc:
            last_err = exc
    if last_err:
        raise last_err
    raise RuntimeError(f"未找到元素（尝试了 {len(cands)} 个定位器）")


async def _screenshot_data_url(page: Any) -> str:
    try:
        png = await page.screenshot(type="png", full_page=False)
        return "data:image/png;base64," + base64.b64encode(png).decode("ascii")
    except Exception:
        return ""


async def execute_recorder_step_on_page(
    page: Any,
    step: dict[str, Any],
    *,
    timeout: float = 15.0,
    context: Any | None = None,
) -> dict[str, Any]:
    """执行一条录制步骤，返回 passed / detail / healed / url / screenshot。"""
    action = str(step.get("action") or "click").lower()
    value = step.get("value")
    loc_action = _selector_to_loc_action(step.get("selector"))

    try:
        if action in {"goto", "open", "navigate"}:
            url = str(value or step.get("page_url") or "").strip()
            if not url:
                return {"passed": False, "detail": "打开页面缺少 URL", "healed": False}
            await page.goto(url, wait_until="domcontentloaded", timeout=int(timeout * 1000))
            return {
                "passed": True,
                "detail": f"打开 {url}",
                "healed": False,
                "url": page.url or url,
                "screenshot": await _screenshot_data_url(page),
            }

        if action in {"fill", "input", "type"}:
            loc, cand, healed = await _wait_for_candidates(page, loc_action, timeout=timeout)
            text = str(value or "")
            await loc.fill("")
            if text:
                await loc.fill(text)
            return {
                "passed": True,
                "detail": _loc_detail(f"输入 {text[:40]}", cand, healed),
                "healed": healed,
                "url": page.url or "",
                "screenshot": await _screenshot_data_url(page),
            }

        if action == "click":
            loc, cand, healed = await _wait_for_candidates(page, loc_action, timeout=timeout, state="visible")
            await loc.click(timeout=int(timeout * 1000))
            return {
                "passed": True,
                "detail": _loc_detail("点击", cand, healed),
                "healed": healed,
                "url": page.url or "",
                "screenshot": await _screenshot_data_url(page),
            }

        if action in {"dblclick", "double_click"}:
            loc, cand, healed = await _wait_for_candidates(page, loc_action, timeout=timeout, state="visible")
            await loc.dblclick(timeout=int(timeout * 1000))
            return {
                "passed": True,
                "detail": _loc_detail("双击", cand, healed),
                "healed": healed,
                "url": page.url or "",
                "screenshot": await _screenshot_data_url(page),
            }

        if action == "hover":
            loc, cand, healed = await _wait_for_candidates(page, loc_action, timeout=timeout, state="visible")
            await loc.hover(timeout=int(timeout * 1000))
            return {
                "passed": True,
                "detail": _loc_detail("悬停", cand, healed),
                "healed": healed,
                "url": page.url or "",
                "screenshot": await _screenshot_data_url(page),
            }

        if action in {"press", "keydown"}:
            key = str(value or "Enter")
            await page.keyboard.press(key)
            return {
                "passed": True,
                "detail": f"按键 {key}",
                "healed": False,
                "url": page.url or "",
                "screenshot": await _screenshot_data_url(page),
            }

        if action == "switch_tab":
            ctx = context or page.context
            pages = list(ctx.pages)
            idx = int(str(value or "0") or 0)
            if idx < 0 or idx >= len(pages):
                return {"passed": False, "detail": f"标签页索引无效: {idx}", "healed": False}
            target = pages[idx]
            await target.bring_to_front()
            return {
                "passed": True,
                "detail": f"切换标签页 #{idx}",
                "healed": False,
                "url": target.url or "",
                "screenshot": await _screenshot_data_url(target),
            }

        if action in {"select", "select_option"}:
            loc, cand, healed = await _wait_for_candidates(page, loc_action, timeout=timeout)
            await loc.select_option(str(value or ""), timeout=int(timeout * 1000))
            return {
                "passed": True,
                "detail": _loc_detail(f"选择 {value}", cand, healed),
                "healed": healed,
                "url": page.url or "",
                "screenshot": await _screenshot_data_url(page),
            }

        if action == "wait":
            seconds = float(value or 1)
            await asyncio.sleep(max(0.0, seconds))
            return {
                "passed": True,
                "detail": f"等待 {seconds}s",
                "healed": False,
                "url": page.url or "",
                "screenshot": await _screenshot_data_url(page),
            }

        return {"passed": False, "detail": f"暂不支持的动作: {action}", "healed": False}
    except Exception as exc:
        msg = str(exc).splitlines()[0] if str(exc) else "执行失败"
        return {
            "passed": False,
            "detail": f"执行失败: {msg}",
            "healed": False,
            "url": page.url if page else "",
            "screenshot": await _screenshot_data_url(page) if page else "",
            "error": msg,
        }


def recorder_step_row_to_dict(row: Any) -> dict[str, Any]:
    import json

    selector: dict[str, Any] = {}
    if getattr(row, "selector_json", None):
        try:
            selector = json.loads(row.selector_json)
        except json.JSONDecodeError:
            selector = {}
    meta: dict[str, Any] = {}
    if getattr(row, "step_meta", None):
        try:
            meta = json.loads(row.step_meta)
        except json.JSONDecodeError:
            meta = {}
    return {
        "id": row.id,
        "step_order": row.step_order,
        "action": row.action,
        "selector": selector,
        "value": row.value,
        "page_url": row.page_url,
        "meta": meta,
    }
