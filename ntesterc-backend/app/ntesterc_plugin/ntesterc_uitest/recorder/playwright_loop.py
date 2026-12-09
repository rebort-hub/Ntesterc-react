# -*- coding: utf-8 -*-
"""在独立线程中运行 Playwright 协程。"""

from __future__ import annotations

import asyncio
import sys
import threading
from typing import Any, Coroutine, TypeVar

T = TypeVar("T")

_loop: asyncio.AbstractEventLoop | None = None
_thread: threading.Thread | None = None
_init_lock = threading.Lock()


def ensure_windows_proactor_policy() -> None:
    if sys.platform == "win32":
        asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())


def _start_loop_thread() -> asyncio.AbstractEventLoop:
    global _loop, _thread
    with _init_lock:
        if _loop is not None:
            return _loop
        ensure_windows_proactor_policy()
        loop = asyncio.new_event_loop()

        def _runner() -> None:
            asyncio.set_event_loop(loop)
            loop.run_forever()

        _thread = threading.Thread(target=_runner, name="nt-playwright-loop", daemon=True)
        _thread.start()
        _loop = loop
        return loop


async def run_playwright(coro: Coroutine[Any, Any, T]) -> T:
    """将 Playwright 协程调度到专用事件循环线程执行。"""
    loop = _start_loop_thread()
    future = asyncio.run_coroutine_threadsafe(coro, loop)
    return await asyncio.wrap_future(future)


def format_playwright_error(exc: BaseException) -> str:
    if isinstance(exc, NotImplementedError):
        return (
            "当前 Windows 事件循环无法启动 Playwright 子进程。"
            "请重启后端服务；若仍失败请使用「Agent + CDP」模式。"
        )
    msg = str(exc).strip() or exc.__class__.__name__
    lower = msg.lower()

    if any(
        token in lower
        for token in (
            "missing x server",
            "xserver",
            "$display",
            "no display",
            "xvfb",
            "ozone_platform_x11",
            "headless: true",
        )
    ) or ("display" in lower and "launch" in lower):
        return (
            "当前 Linux 环境无图形界面,请先开启录制面板中的「无头模式」开关后再开始录制"
        )
    return msg