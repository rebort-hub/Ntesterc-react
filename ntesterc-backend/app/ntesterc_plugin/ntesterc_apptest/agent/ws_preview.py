# -*- coding: utf-8 -*-
# @author: ntesterc
"""前端预览 WebSocket：/apptest/agent/preview/view/{deviceId}/{jwt}."""

from __future__ import annotations

import json

from fastapi import APIRouter, Path, WebSocket, WebSocketDisconnect
from sqlalchemy import select

from app.ntesterc_core.ntesterc_database import async_db_session
from app.ntesterc_core.ntesterc_deps import _verify_token

from ..device.model import AppDeviceModel
from .node_tunnel_manager import agent_node_manager, device_resolution
from .preview_manager import device_preview_manager

AppAgentPreviewWsRouter = APIRouter(
    prefix="/agent/preview",
    tags=["APP设备预览WS"],
)


@AppAgentPreviewWsRouter.websocket("/view/{device_id}/{token}")
async def app_agent_preview_view(
    websocket: WebSocket,
    device_id: str = Path(...),
    token: str = Path(...),
) -> None:
    """前端订阅设备实时画面（用户 JWT）。"""
    await websocket.accept()
    redis = websocket.app.state.redis
    try:
        async with async_db_session() as db:
            await _verify_token(token, db, redis)
    except Exception:
        await websocket.close(code=4001, reason="invalid user token")
        return

    async with async_db_session() as db:
        result = await db.execute(
            select(AppDeviceModel).where(
                AppDeviceModel.id == int(device_id),
                AppDeviceModel.is_deleted == False,  # noqa: E712
            )
        )
        device = result.scalar_one_or_none()
        if not device:
            await websocket.close(code=4004, reason="device not found")
            return
        channel_id = str(device.id)
        udid = device.udid
        platform = device.platform
        resolution = device_resolution(device)
    await device_preview_manager.connect_viewer(channel_id, websocket)
    node_online = await agent_node_manager.is_device_node_online(channel_id)
    await websocket.send_json(
        {
            "type": "connected",
            "data": {
                "deviceId": channel_id,
                "agentOnline": node_online or agent_node_manager.is_streaming(channel_id),
                "udid": udid,
                "platform": platform,
                "resolution": resolution,
            },
        }
    )
    await agent_node_manager.on_viewer_joined(channel_id)
    try:
        while True:
            text = await websocket.receive_text()
            if text == "ping":
                await websocket.send_text("pong")
                continue
            try:
                msg = json.loads(text)
            except json.JSONDecodeError:
                continue
            if msg.get("type") == "prefer_stream":
                data = msg.get("data") or {}
                mode = str(data.get("streamMode") or "adb")
                await agent_node_manager.restart_stream(channel_id, stream_mode=mode)
    except WebSocketDisconnect:
        pass
    finally:
        device_preview_manager.disconnect_viewer(channel_id, websocket)
        await agent_node_manager.on_viewer_left(channel_id)
