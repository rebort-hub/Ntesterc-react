# -*- coding: utf-8 -*-
"""服务端录制引擎。"""

from __future__ import annotations

import asyncio
import base64
import platform
from dataclasses import dataclass, field
from typing import Any, Callable

from .embed_step_runner import execute_recorder_step_on_page
from .inject_scripts import RECORDER_JS, build_extract_elements_script, build_pick_at_point_script
from .playwright_loop import run_playwright


def _ensure_playwright():
    try:
        from playwright.async_api import async_playwright
    except ModuleNotFoundError as exc:
        raise ModuleNotFoundError(
            "未安装 Playwright。请执行: pip install playwright && python -m playwright install chromium"
        ) from exc
    return async_playwright


def _normalize_cdp_url(cdp_url: str) -> str:
    url = (cdp_url or "").strip().rstrip("/")
    if not url:
        return ""
    if url.startswith("ws://") or url.startswith("wss://"):
        return url
    return url


def _is_navigable_url(url: str) -> bool:
    from urllib.parse import urlparse

    raw = (url or "").strip()
    if not raw:
        return False
    lowered = raw.lower()
    if lowered in {"about:blank", "chrome://new-tab-page/"} or lowered.startswith(
        ("about:", "chrome://", "devtools://", "data:")
    ):
        return False
    normalized = raw if raw.startswith(("http://", "https://")) else f"https://{raw}"
    parsed = urlparse(normalized)
    return parsed.scheme in {"http", "https"} and bool(parsed.netloc)


@dataclass
class EmbedRecordRuntime:
    session_key: str
    playwright: Any = None
    browser: Any = None
    context: Any = None
    page: Any = None
    cdp_url: str = ""
    owns_browser: bool = False
    known_pages: list[Any] = field(default_factory=list)
    listeners_bound: bool = False
    screencast_cdp: Any = None
    screencast_callback: Callable[[str, bytes], None] | None = None
    lock: asyncio.Lock = field(default_factory=asyncio.Lock)


class EmbedRecorderManager:
    """按 session_key 管理嵌入式录制运行时。"""

    def __init__(self) -> None:
        self._runtimes: dict[str, EmbedRecordRuntime] = {}
        self._mgr_lock: asyncio.Lock | None = None
        self._debug_stop: dict[str, bool] = {}

    def _manager_lock(self) -> asyncio.Lock:
        if self._mgr_lock is None:
            self._mgr_lock = asyncio.Lock()
        return self._mgr_lock

    def is_running(self, session_key: str) -> bool:
        runtime = self._runtimes.get(session_key)
        return bool(runtime and runtime.page)

    def request_debug_stop(self, session_key: str) -> None:
        self._debug_stop[session_key] = True

    def clear_debug_stop(self, session_key: str) -> None:
        self._debug_stop.pop(session_key, None)

    def debug_stop_requested(self, session_key: str) -> bool:
        return bool(self._debug_stop.get(session_key))

    async def start(
        self,
        session_key: str,
        *,
        url: str = "",
        cdp_url: str = "",
        headless: bool | None = None,
    ) -> dict[str, Any]:
        return await run_playwright(self._start_impl(session_key, url=url, cdp_url=cdp_url, headless=headless))

    async def _start_impl(
        self,
        session_key: str,
        *,
        url: str = "",
        cdp_url: str = "",
        headless: bool | None = None,
    ) -> dict[str, Any]:
        await self._stop_impl(session_key)
        async with self._manager_lock():
            runtime = EmbedRecordRuntime(session_key=session_key)
            self._runtimes[session_key] = runtime

        async with runtime.lock:
            pw_factory = _ensure_playwright()
            runtime.playwright = await pw_factory().start()
            normalized_cdp = _normalize_cdp_url(cdp_url)

            if normalized_cdp:
                runtime.browser = await runtime.playwright.chromium.connect_over_cdp(normalized_cdp)
                runtime.cdp_url = normalized_cdp
                runtime.owns_browser = False
                runtime.context = await self._resolve_context(runtime.browser)
                runtime.page = await self._resolve_page(runtime.context)
            else:
                is_linux = platform.system().lower() != "windows"
                launch_headless = headless if headless is not None else is_linux
                launch_kwargs: dict[str, Any] = {"headless": launch_headless}
                if not is_linux:
                    launch_kwargs["channel"] = "chrome"
                runtime.browser = await runtime.playwright.chromium.launch(**launch_kwargs)
                runtime.owns_browser = True
                runtime.context = await runtime.browser.new_context(viewport={"width": 1440, "height": 900})
                runtime.page = await runtime.context.new_page()

            runtime.known_pages = list(runtime.context.pages)
            self._bind_page_listeners(runtime)
            if _is_navigable_url(url):
                await runtime.page.goto(url, wait_until="domcontentloaded", timeout=60000)
            await self._inject(runtime)
            state = await self._build_browser_state(runtime, include_screenshot=True)
            return {
                "session_key": session_key,
                "url": state.get("url") or "",
                "mode": "cdp" if normalized_cdp else "local",
                **state,
            }

    async def poll(self, session_key: str) -> dict[str, Any]:
        return await run_playwright(self._poll_impl(session_key))

    async def start_screencast(
        self, session_key: str, on_frame: Callable[[str, bytes], None]
    ) -> None:
        await run_playwright(self._start_screencast_impl(session_key, on_frame))

    async def stop_screencast(self, session_key: str) -> None:
        await run_playwright(self._stop_screencast_impl(session_key))

    async def _start_screencast_impl(
        self, session_key: str, on_frame: Callable[[str, bytes], None]
    ) -> None:
        runtime = self._runtimes.get(session_key)
        if not runtime or not runtime.page:
            return
        async with runtime.lock:
            runtime.screencast_callback = on_frame
            await self._attach_screencast(runtime)

    async def _stop_screencast_impl(self, session_key: str) -> None:
        runtime = self._runtimes.get(session_key)
        if not runtime:
            return
        async with runtime.lock:
            await self._detach_screencast(runtime)
            runtime.screencast_callback = None

    async def _attach_screencast(self, runtime: EmbedRecordRuntime) -> None:
        await self._detach_screencast(runtime)
        page = runtime.page
        if not page or not runtime.screencast_callback:
            return
        try:
            cdp = await page.context.new_cdp_session(page)
            runtime.screencast_cdp = cdp

            def _on_frame(params: dict[str, Any]) -> None:
                async def _handle() -> None:
                    data = params.get("data")
                    session_id = params.get("sessionId")
                    if data and runtime.screencast_callback:
                        try:
                            frame = base64.b64decode(data)
                            runtime.screencast_callback(runtime.session_key, frame)
                        except Exception:
                            pass
                    if session_id and runtime.screencast_cdp:
                        try:
                            await runtime.screencast_cdp.send(
                                "Page.screencastFrameAck", {"sessionId": session_id}
                            )
                        except Exception:
                            pass

                asyncio.create_task(_handle())

            cdp.on("Page.screencastFrame", _on_frame)
            await cdp.send(
                "Page.startScreencast",
                {
                    "format": "jpeg",
                    "quality": 80,
                    "maxWidth": 1440,
                    "maxHeight": 900,
                    "everyNthFrame": 1,
                },
            )
        except Exception:
            runtime.screencast_cdp = None

    async def _detach_screencast(self, runtime: EmbedRecordRuntime) -> None:
        cdp = runtime.screencast_cdp
        runtime.screencast_cdp = None
        if not cdp:
            return
        try:
            await cdp.send("Page.stopScreencast")
        except Exception:
            pass
        try:
            await cdp.detach()
        except Exception:
            pass

    async def _restart_screencast_if_needed(self, runtime: EmbedRecordRuntime) -> None:
        if runtime.screencast_callback:
            await self._attach_screencast(runtime)

    async def browser_control(
        self,
        session_key: str,
        *,
        action: str,
        url: str = "",
        index: int | None = None,
    ) -> dict[str, Any]:
        return await run_playwright(
            self._browser_control_impl(session_key, action=action, url=url, index=index)
        )

    async def _poll_impl(self, session_key: str) -> dict[str, Any]:
        runtime = self._runtimes.get(session_key)
        if not runtime or not runtime.page:
            return {"actions": [], "url": "", "screenshot": "", "tabs": [], "active_tab_index": 0}

        async with runtime.lock:
            page = await self._sync_active_page(runtime)
            switched = False
            tab_index = -1
            pages = list(runtime.context.pages) if runtime.context else []
            if len(pages) > len(runtime.known_pages):
                page = pages[-1]
                runtime.page = page
                runtime.known_pages = pages
                switched = True
                tab_index = len(pages) - 1
                await self._inject(runtime)

            exists = await page.evaluate("() => !!window.__ntEmbedRecorder")
            if not exists:
                await self._inject(runtime)
                actions: list[dict[str, Any]] = []
            else:
                actions = await page.evaluate("() => (window.__ntEmbedRecorder.get() || [])") or []

            if switched:
                actions = [{"action": "switch_tab", "index": tab_index, "name": "切换标签页"}] + actions

            from .embed_screencast import embed_screencast_hub

            include_shot = embed_screencast_hub.viewer_count(session_key) == 0
            state = await self._build_browser_state(runtime, include_screenshot=include_shot)
            return {
                "actions": actions,
                "url": state.get("url") or "",
                "screenshot": state.get("screenshot") or "",
                "tabs": state.get("tabs") or [],
                "active_tab_index": state.get("active_tab_index", 0),
            }

    async def _browser_control_impl(
        self,
        session_key: str,
        *,
        action: str,
        url: str = "",
        index: int | None = None,
    ) -> dict[str, Any]:
        runtime = self._runtimes.get(session_key)
        if not runtime or not runtime.page:
            raise RuntimeError("嵌入式录制未启动")
        async with runtime.lock:
            page = runtime.page
            act = (action or "state").strip().lower()
            if act == "back":
                await page.go_back(wait_until="domcontentloaded", timeout=30000)
            elif act == "forward":
                await page.go_forward(wait_until="domcontentloaded", timeout=30000)
            elif act == "reload":
                await page.reload(wait_until="domcontentloaded", timeout=30000)
            elif act == "navigate":
                target = (url or "").strip()
                if not target:
                    raise RuntimeError("请填写要打开的地址")
                await page.goto(target, wait_until="domcontentloaded", timeout=60000)
            elif act == "switch_tab":
                pages = list(runtime.context.pages) if runtime.context else []
                tab_index = int(index if index is not None else -1)
                if tab_index < 0 or tab_index >= len(pages):
                    raise RuntimeError("标签页不存在")
                runtime.page = pages[tab_index]
                runtime.known_pages = pages
                await self._inject(runtime)
                await self._restart_screencast_if_needed(runtime)
            elif act == "close_tab":
                pages = list(runtime.context.pages) if runtime.context else []
                tab_index = int(index if index is not None else -1)
                if tab_index < 0 or tab_index >= len(pages):
                    raise RuntimeError("标签页不存在")
                if len(pages) <= 1:
                    raise RuntimeError("至少保留一个标签页")
                closing = pages[tab_index]
                if closing == runtime.page:
                    fallback_index = tab_index - 1 if tab_index > 0 else 1
                    runtime.page = pages[fallback_index]
                    await self._inject(runtime)
                await closing.close()
                runtime.known_pages = list(runtime.context.pages)
                await self._restart_screencast_if_needed(runtime)
            elif act != "state":
                raise RuntimeError(f"不支持的浏览器操作: {action}")
            return await self._build_browser_state(runtime, include_screenshot=True)

    async def pointer_at(
        self,
        session_key: str,
        *,
        x: float,
        y: float,
        action: str = "click",
    ) -> dict[str, Any]:
        return await run_playwright(self._pointer_at_impl(session_key, x=x, y=y, action=action))

    async def _pointer_at_impl(
        self,
        session_key: str,
        *,
        x: float,
        y: float,
        action: str = "click",
    ) -> dict[str, Any]:
        runtime = self._runtimes.get(session_key)
        if not runtime or not runtime.page:
            raise RuntimeError("嵌入式录制未启动")
        async with runtime.lock:
            page = runtime.page
            px = max(0.0, float(x))
            py = max(0.0, float(y))
            await page.mouse.click(px, py)
            picked: dict[str, Any] | None = None
            if str(action).lower() == "pick":
                script = build_pick_at_point_script()
                picked = await page.evaluate(script, {"x": px, "y": py})
            viewport = await page.evaluate(
                "() => ({width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio||1})"
            )
            state = await self._build_browser_state(runtime, include_screenshot=True)
            return {
                "action": action,
                "x": px,
                "y": py,
                "picked": picked,
                "url": state.get("url") or page.url or "",
                "viewport": viewport or {"width": 0, "height": 0, "dpr": 1},
                "screenshot": state.get("screenshot") or "",
                "tabs": state.get("tabs") or [],
                "active_tab_index": state.get("active_tab_index", 0),
            }

    async def execute_step(self, session_key: str, step: dict[str, Any], *, timeout: float = 15.0) -> dict[str, Any]:
        return await run_playwright(self._execute_step_impl(session_key, step, timeout=timeout))

    async def _execute_step_impl(
        self, session_key: str, step: dict[str, Any], *, timeout: float = 15.0
    ) -> dict[str, Any]:
        runtime = self._runtimes.get(session_key)
        if not runtime or not runtime.page:
            raise RuntimeError("调试浏览器未启动，请先「开始调试」")
        async with runtime.lock:
            page = runtime.page
            result = await execute_recorder_step_on_page(
                page,
                step,
                timeout=timeout,
                context=runtime.context,
            )
            if result.get("passed") and runtime.context:
                pages = list(runtime.context.pages)
                url = str(result.get("url") or "")
                for p in pages:
                    if p.url == url:
                        runtime.page = p
                        break
            state = await self._build_browser_state(runtime, include_screenshot=True)
            result["url"] = state.get("url") or result.get("url") or ""
            result["screenshot"] = state.get("screenshot") or result.get("screenshot") or ""
            result["tabs"] = state.get("tabs") or []
            result["active_tab_index"] = state.get("active_tab_index", 0)
            return result

    async def debug_snapshot(self, session_key: str) -> dict[str, Any]:
        return await run_playwright(self._debug_snapshot_impl(session_key))

    async def _debug_snapshot_impl(self, session_key: str) -> dict[str, Any]:
        runtime = self._runtimes.get(session_key)
        if not runtime or not runtime.page:
            return {"url": "", "screenshot": "", "tabs": [], "active_tab_index": 0}
        async with runtime.lock:
            await self._sync_active_page(runtime)
            return await self._build_browser_state(runtime, include_screenshot=True)

    async def capture_elements(self, session_key: str, limit: int = 200) -> dict[str, Any]:
        return await run_playwright(self._capture_elements_impl(session_key, limit=limit))

    async def _capture_elements_impl(self, session_key: str, limit: int = 200) -> dict[str, Any]:
        runtime = self._runtimes.get(session_key)
        if not runtime or not runtime.page:
            return {"elements": [], "screenshot": "", "url": "", "viewport": {"width": 0, "height": 0, "dpr": 1}}
        async with runtime.lock:
            page = runtime.page
            script = build_extract_elements_script(limit=limit)
            elements = await page.evaluate(script) or []
            png = await page.screenshot(type="png", full_page=False)
            screenshot = "data:image/png;base64," + base64.b64encode(png).decode("ascii")
            viewport = await page.evaluate(
                "() => ({width: window.innerWidth, height: window.innerHeight, dpr: window.devicePixelRatio||1})"
            )
            return {
                "elements": elements,
                "screenshot": screenshot,
                "url": page.url or "",
                "viewport": viewport or {"width": 0, "height": 0, "dpr": 1},
            }

    async def stop(self, session_key: str) -> None:
        await run_playwright(self._stop_impl(session_key))

    async def _stop_impl(self, session_key: str) -> None:
        from .embed_screencast import embed_screencast_hub

        await embed_screencast_hub.force_stop(session_key)
        runtime = self._runtimes.pop(session_key, None)
        if not runtime:
            return
        async with runtime.lock:
            await self._detach_screencast(runtime)
            runtime.screencast_callback = None
            try:
                if runtime.owns_browser and runtime.browser:
                    await runtime.browser.close()
                elif runtime.browser:
                    await runtime.browser.close()
            except Exception:
                pass
            runtime.page = None
            runtime.context = None
            runtime.browser = None
            try:
                if runtime.playwright:
                    await runtime.playwright.stop()
            except Exception:
                pass
            runtime.playwright = None

    def _bind_page_listeners(self, runtime: EmbedRecordRuntime) -> None:
        if runtime.listeners_bound or not runtime.context:
            return
        runtime.listeners_bound = True

        def _on_page(page: Any) -> None:
            async def _handle() -> None:
                async with runtime.lock:
                    runtime.known_pages = list(runtime.context.pages)
                    runtime.page = page
                    await self._inject(runtime)
                    await self._restart_screencast_if_needed(runtime)

            asyncio.create_task(_handle())

        runtime.context.on("page", _on_page)

    async def _sync_active_page(self, runtime: EmbedRecordRuntime) -> Any:
        pages = list(runtime.context.pages) if runtime.context else []
        runtime.known_pages = pages
        if runtime.page and runtime.page in pages:
            return runtime.page
        if pages:
            runtime.page = pages[-1]
            await self._inject(runtime)
            await self._restart_screencast_if_needed(runtime)
            return runtime.page
        return runtime.page

    async def _build_browser_state(
        self, runtime: EmbedRecordRuntime, *, include_screenshot: bool = False
    ) -> dict[str, Any]:
        page = runtime.page
        if not page:
            return {"url": "", "screenshot": "", "tabs": [], "active_tab_index": 0}
        pages = list(runtime.context.pages) if runtime.context else [page]
        tabs: list[dict[str, Any]] = []
        active_index = 0
        for idx, item in enumerate(pages):
            title = ""
            try:
                title = await item.title()
            except Exception:
                title = ""
            tab_url = item.url or ""
            if not title.strip():
                title = tab_url or f"标签 {idx + 1}"
            is_active = item == page
            if is_active:
                active_index = idx
            tabs.append({"index": idx, "title": title, "url": tab_url, "active": is_active})
        screenshot = ""
        if include_screenshot:
            try:
                png = await page.screenshot(type="png", full_page=False)
                screenshot = "data:image/png;base64," + base64.b64encode(png).decode("ascii")
            except Exception:
                screenshot = ""
        return {
            "url": page.url or "",
            "screenshot": screenshot,
            "tabs": tabs,
            "active_tab_index": active_index,
        }

    async def _inject(self, runtime: EmbedRecordRuntime) -> None:
        if not runtime.page:
            return
        try:
            await runtime.page.add_init_script(RECORDER_JS)
        except Exception:
            pass
        await runtime.page.evaluate(RECORDER_JS)

    async def _resolve_context(self, browser: Any) -> Any:
        for ctx in browser.contexts:
            for page in ctx.pages:
                url = (page.url or "").strip()
                if url and url not in ("about:blank", "chrome://new-tab-page/") and not url.startswith(
                    ("chrome://", "devtools://")
                ):
                    return ctx
        if browser.contexts:
            return browser.contexts[0]
        return await browser.new_context(viewport={"width": 1440, "height": 900})

    async def _resolve_page(self, context: Any) -> Any:
        for page in context.pages:
            url = (page.url or "").strip()
            if url and url not in ("about:blank", "chrome://new-tab-page/") and not url.startswith(
                ("chrome://", "devtools://")
            ):
                return page
        if context.pages:
            return context.pages[0]
        return await context.new_page()


embed_recorder_manager = EmbedRecorderManager()

from .embed_screencast import embed_screencast_hub  # noqa: E402

embed_screencast_hub.bind_engine(
    start_fn=embed_recorder_manager.start_screencast,
    stop_fn=embed_recorder_manager.stop_screencast,
)
