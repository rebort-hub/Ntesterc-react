# -*- coding: utf-8 -*-
"""Agent 实时预览 WebSocket（单独注册，不走 HTTP 限流）。"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Path, Query, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.ntesterc_core.ntesterc_database import async_db_session
from app.ntesterc_core.ntesterc_deps import _verify_token

from ..model import UiAgentModel
from .preview_manager import preview_manager

UiAgentPreviewRouter = APIRouter(
    prefix="/agent/preview",
    tags=["UI测试Agent实时预览"],
)


async def _resolve_agent_by_token(agent_token: str) -> UiAgentModel | None:
    token = (agent_token or "").strip()
    if not token:
        return None
    async with async_db_session() as db:
        sql = select(UiAgentModel).where(
            UiAgentModel.agent_token == token,
            UiAgentModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        return result.scalar_one_or_none()


async def _resolve_agent_by_id(agent_id: int) -> UiAgentModel | None:
    async with async_db_session() as db:
        sql = select(UiAgentModel).where(
            UiAgentModel.id == agent_id,
            UiAgentModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        return result.scalar_one_or_none()


@UiAgentPreviewRouter.websocket("/push")
async def agent_preview_push_controller(
    websocket: WebSocket,
    token: str = Query(..., description="Agent Token"),
) -> None:
    """Agent 推送 JPEG/PNG 帧（binary）。"""
    await websocket.accept()
    agent = await _resolve_agent_by_token(token)
    if not agent:
        await websocket.close(code=4001, reason="invalid agent token")
        return

    agent_id = str(agent.id)
    await preview_manager.connect_agent(agent_id, websocket)
    try:
        while True:
            message = await websocket.receive()
            if message.get("type") == "websocket.disconnect":
                break
            frame = message.get("bytes")
            if frame:
                await preview_manager.broadcast_frame(agent_id, frame)
            text = message.get("text")
            if text == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        pass
    finally:
        preview_manager.disconnect_agent(agent_id, websocket)


@UiAgentPreviewRouter.websocket("/view/{agent_id}")
async def agent_preview_view_controller(
    websocket: WebSocket,
    agent_id: Annotated[int, Path(description="Agent ID")],
    token: str = Query(..., description="用户 JWT"),
) -> None:
    """前端订阅实例实时画面（用户 JWT）。"""
    await websocket.accept()
    redis = websocket.app.state.redis
    try:
        async with async_db_session() as db:
            await _verify_token(token, db, redis)
    except Exception:
        await websocket.close(code=4001, reason="invalid user token")
        return

    agent = await _resolve_agent_by_id(agent_id)
    if not agent:
        await websocket.close(code=4004, reason="agent not found")
        return

    agent_key = str(agent.id)
    await preview_manager.connect_viewer(agent_key, websocket)
    await websocket.send_json(
        {
            "type": "connected",
            "data": {
                "agentId": agent.id,
                "agentOnline": preview_manager.has_agent(agent_key),
            },
        }
    )
    try:
        while True:
            text = await websocket.receive_text()
            if text == "ping":
                await websocket.send_text("pong")
    except WebSocketDisconnect:
        pass
    finally:
        preview_manager.disconnect_viewer(agent_key, websocket)
