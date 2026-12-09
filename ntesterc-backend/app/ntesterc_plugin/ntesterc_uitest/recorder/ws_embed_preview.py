# -*- coding: utf-8 -*-
"""WebSocket"""

from __future__ import annotations

import asyncio
from typing import Annotated

from fastapi import APIRouter, Path, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.ntesterc_core.ntesterc_database import async_db_session
from app.ntesterc_core.ntesterc_deps import _verify_token

from .embed_screencast import embed_screencast_hub
from .model import UiRecorderSessionModel

UiRecorderPreviewRouter = APIRouter(
    prefix="/recorder/preview",
    tags=["UI录制实时预览"],
)


async def _resolve_session(session_key: str) -> UiRecorderSessionModel | None:
    key = (session_key or "").strip()
    if not key:
        return None
    async with async_db_session() as db:
        sql = select(UiRecorderSessionModel).where(
            UiRecorderSessionModel.session_key == key,
            UiRecorderSessionModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        return result.scalar_one_or_none()


@UiRecorderPreviewRouter.websocket("/stream/{session_key}")
async def embed_preview_stream(
    websocket: WebSocket,
    session_key: Annotated[str, Path(description="录制会话 Key")],
    token: Annotated[str | None, Query()] = None,
) -> None:
    embed_screencast_hub.set_main_loop(asyncio.get_running_loop())
    await websocket.accept()
    redis = websocket.app.state.redis
    try:
        async with async_db_session() as db:
            await _verify_token(token or "", db, redis)
    except Exception:
        await websocket.close(code=4001, reason="invalid token")
        return
    session = await _resolve_session(session_key)
    if not session:
        await websocket.close(code=4004, reason="session not found")
        return
    if session.session_status != "active":
        await websocket.close(code=4003, reason="session not active")
        return

    await embed_screencast_hub.connect(session_key, websocket)
    await websocket.send_json({"type": "connected", "data": {"sessionKey": session_key, "mode": "screencast"}})
    try:
        while True:
            text = await websocket.receive_text()
            if text == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        pass
    finally:
        await embed_screencast_hub.disconnect(session_key, websocket)
