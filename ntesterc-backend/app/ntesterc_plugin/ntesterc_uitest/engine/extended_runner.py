# -*- coding: utf-8 -*-
"""扩展步骤执行 — 浏览器增强 / 网络 / 桌面与视觉占位。"""

from __future__ import annotations

from typing import Any, Tuple

from .step_catalog import STEP_DEFS, TYPE_TO_COMPONENT, runtime_label


_DESKTOP_MSG = "该步骤需在客户端桌面自动化引擎中执行（即将支持）"
_VISUAL_MSG = "该步骤需在客户端视觉识别引擎中执行（即将支持）"


async def _stub(step: dict[str, Any], message: str) -> Tuple[bool, str]:
    name = step.get("name") or "步骤"
    return False, f"{name}：{message}"


async def run_extended_step(
    step_type: int,
    step: dict[str, Any],
    driver: Any,
    action: dict[str, Any],
    browser: int,
    result_id: str,
) -> Tuple[bool, str]:
    """执行 type >= 100 的扩展步骤。返回 (ok, message)。"""
    component = TYPE_TO_COMPONENT.get(step_type, step.get("name") or "")
    step_def = STEP_DEFS.get(component) or STEP_DEFS.get(str(step.get("name") or ""))

    if step_def and step_def.runtime == "desktop":
        return await _stub(step, _DESKTOP_MSG)
    if step_def and step_def.runtime == "visual":
        return await _stub(step, _VISUAL_MSG)
    if step_def and step_def.runtime == "excel" and not step_def.implemented:
        return await _stub(step, "Excel 步骤引擎即将支持")
    if step_def and not step_def.implemented:
        return await _stub(step, f"{runtime_label(step_def.runtime)}步骤即将支持")

    # ── 条件 / 循环结构（与核心类型对齐）────────────────────────
    if step_type in (400, 404):
        return True, f"{step.get('name')}：请使用子步骤配置条件分支（云端执行将按 IF 处理）"
    if step_type in (401, 402, 403, 405):
        return await _stub(step, "多分支条件块需在编排台成组配置，云端执行即将支持")
    if step_type == 500:
        return True, f"{step.get('name')}：循环体请在子步骤中配置"
    if step_type in (501, 502, 503, 504):
        return await _stub(step, "循环控制块云端执行即将支持")
    if 600 <= step_type <= 604:
        return await _stub(step, "异常处理块云端执行即将支持")
    if 700 <= step_type <= 703:
        return await _stub(step, "文件/数据库校验步骤即将支持")
    if 800 <= step_type <= 802:
        return await _stub(step, "获取信息类步骤即将支持")
    if 900 <= step_type <= 917 or 1200 <= step_type <= 1201:
        return await _stub(step, "通用扩展步骤即将支持")

    # ── 浏览器增强（Playwright 可实现部分）──────────────────────
    if step_type == 100:
        xpath = str(action.get("element") or "")
        if not xpath:
            return False, "xpath查找：请填写 XPath"
        try:
            await driver.locator(f"xpath={xpath}").wait_for(state="attached", timeout=int(action.get("timeout", 15)) * 1000)
            return True, "xpath 元素已找到"
        except Exception as exc:
            return False, f"xpath查找失败：{exc}"

    if step_type == 101:
        from .playwright_runner import handle_element

        ok, el = await handle_element(driver, action, result_id, browser)
        if not ok:
            return False, str(el)
        value = str(action.get("input") or action.get("element") or "")
        try:
            await el.select_option(value)
            return True, f"下拉框已选择：{value}"
        except Exception as exc:
            return False, f"下拉框选择失败：{exc}"

    if step_type in (102, 103, 109):
        from .playwright_runner import handle_element

        ok, el = await handle_element(driver, action, result_id, browser)
        if not ok:
            return step_type != 103, str(el)
        try:
            visible = await el.is_visible()
            if step_type == 109:
                checked = await el.is_checked()
                return True, f"选中状态：{checked}"
            return True, f"元素存在：{visible}"
        except Exception as exc:
            return False, f"元素状态检查失败：{exc}"

    if step_type == 108:
        from .playwright_runner import handle_element

        ok, el = await handle_element(driver, action, result_id, browser)
        if not ok:
            return False, str(el)
        try:
            text = await el.inner_text()
            return True, f"控件内容：{text[:200]}"
        except Exception as exc:
            return False, f"获取控件内容失败：{exc}"

    if step_type == 111:
        from .playwright_runner import handle_element

        ok, el = await handle_element(driver, action, result_id, browser)
        if not ok:
            return False, str(el)
        attr = str(action.get("input") or "value")
        try:
            value = await el.get_attribute(attr)
            return True, f"属性 {attr}={value}"
        except Exception as exc:
            return False, f"获取属性值失败：{exc}"

    if step_type == 113:
        xpath = str(action.get("element") or "")
        op = str(action.get("input") or "click")
        if not xpath:
            return False, "xpath操作：请填写 XPath"
        try:
            locator = driver.locator(f"xpath={xpath}")
            if op == "click":
                await locator.click()
            elif op == "fill":
                await locator.fill(str(action.get("value") or ""))
            else:
                await locator.click()
            return True, f"xpath操作成功：{op}"
        except Exception as exc:
            return False, f"xpath操作失败：{exc}"

    if step_type == 116:
        try:
            url = driver.url
            return True, f"当前 URL：{url}"
        except Exception as exc:
            return False, f"获取当前URL失败：{exc}"

    if step_type == 117:
        frame_sel = str(action.get("element") or "")
        if not frame_sel:
            return False, "Frame切换：请填写 frame 选择器"
        return True, f"Frame切换已记录：{frame_sel}（执行上下文切换即将完善）"

    if step_type == 118:
        return True, "已退出 Frame（执行上下文切换即将完善）"

    if step_type == 119:
        from .playwright_runner import playwright_screenshot

        path = await playwright_screenshot(driver, browser, result_id)
        return True, f"截图已保存：{path or 'ok'}"

    if step_type == 1100:
        import json
        import urllib.request

        url = str(action.get("element") or action.get("url") or "")
        method = str(action.get("input") or "GET").upper()
        if not url:
            return False, "Http请求：请填写 URL"
        try:
            body = action.get("body")
            data = None
            headers = {"Content-Type": "application/json"}
            if body:
                data = json.dumps(body).encode("utf-8") if isinstance(body, (dict, list)) else str(body).encode("utf-8")
            req = urllib.request.Request(url, data=data, method=method, headers=headers)
            with urllib.request.urlopen(req, timeout=int(action.get("timeout", 30))) as resp:
                content = resp.read(4096).decode("utf-8", errors="replace")
            return True, f"HTTP {method} {url} → {content[:200]}"
        except Exception as exc:
            return False, f"Http请求失败：{exc}"

    return await _stub(step, f"未知扩展步骤类型 {step_type}")
