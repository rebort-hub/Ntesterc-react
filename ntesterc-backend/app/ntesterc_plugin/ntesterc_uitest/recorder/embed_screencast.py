# -*- coding: utf-8 -*-
"""实时广播"""

from __future__ import annotations

import asyncio
from typing import Callable, Set

from fastapi import WebSocket

FrameCallback = Callable[[str, bytes], None]


class EmbedScreencastHub:
    def __init__(self) -> None:
        self._viewers: dict[str, Set[WebSocket]] = {}
        self._main_loop: asyncio.AbstractEventLoop | None = None
        self._start_fn: Callable[[str, FrameCallback], asyncio.Future] | None = None
        self._stop_fn: Callable[[str], asyncio.Future] | None = None

    def bind_engine(
        self,
        *,
        start_fn: Callable[[str, FrameCallback], asyncio.Future],
        stop_fn: Callable[[str], asyncio.Future],
    ) -> None:
        self._start_fn = start_fn
        self._stop_fn = stop_fn

    def set_main_loop(self, loop: asyncio.AbstractEventLoop) -> None:
        self._main_loop = loop

    def schedule_frame(self, session_key: str, frame: bytes) -> None:
        loop = self._main_loop
        if loop is None or not loop.is_running():
            return
        asyncio.run_coroutine_threadsafe(self.broadcast(session_key, frame), loop)

    def viewer_count(self, session_key: str) -> int:
        return len(self._viewers.get(session_key, set()))

    async def connect(self, session_key: str, websocket: WebSocket) -> None:
        self._viewers.setdefault(session_key, set()).add(websocket)
        if self.viewer_count(session_key) == 1 and self._start_fn is not None:
            await self._start_fn(session_key, self.schedule_frame)

    async def disconnect(self, session_key: str, websocket: WebSocket) -> None:
        viewers = self._viewers.get(session_key, set())
        viewers.discard(websocket)
        if not viewers:
            self._viewers.pop(session_key, None)
            if self._stop_fn is not None:
                await self._stop_fn(session_key)

    async def broadcast(self, session_key: str, frame: bytes) -> int:
        viewers = list(self._viewers.get(session_key, set()))
        if not viewers:
            return 0
        dead: Set[WebSocket] = set()
        for ws in viewers:
            try:
                await ws.send_bytes(frame)
            except Exception:
                dead.add(ws)
        for ws in dead:
            await self.disconnect(session_key, ws)
        return len(viewers) - len(dead)

    async def force_stop(self, session_key: str) -> None:
        viewers = list(self._viewers.pop(session_key, set()))
        if self._stop_fn is not None:
            try:
                await self._stop_fn(session_key)
            except Exception:
                pass
        for ws in viewers:
            try:
                await ws.close(code=1000, reason="recording stopped")
            except Exception:
                pass


embed_screencast_hub = EmbedScreencastHub()
