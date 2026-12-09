# -*- coding: utf-8 -*-
# @author: ntesterc
"""设备推流节点长连接 WebSocket：/apptest/agent/node/ws?token=。"""

from __future__ import annotations

import json

from fastapi import APIRouter, Query, WebSocket, WebSocketDisconnect

from app.ntesterc_core.ntesterc_database import async_db_session
from app.ntesterc_core.ntesterc_logging import log

from .device_cloud_ops import (
    append_logcat_lines,
    save_adb_result,
    save_app_list,
    save_install_result,
    save_logcat_state,
    save_perf_result,
    save_screenshot,
    save_shell_result,
)
from .node_tunnel_manager import agent_node_manager
from .schema import AgentHeartbeatBody, DiscoveredDeviceItem
from .service import AppAgentService

AppAgentNodeWsRouter = APIRouter(
    prefix="/agent/node",
    tags=["APP设备推流节点WS"],
)


@AppAgentNodeWsRouter.websocket("/ws")
async def app_agent_node_tunnel(
    websocket: WebSocket,
    token: str = Query(...),
) -> None:
    """设备云节点长连接。"""
    await websocket.accept()
    async with async_db_session() as db:
        agent = await AppAgentService.resolve_agent_by_token(db, token)
        if not agent:
            await websocket.close(code=4001, reason="invalid agent token")
            return
        agent_id = int(agent.id)
        agent_token = agent.agent_token

    await agent_node_manager.register_node(agent_id, websocket)
    try:
        while True:
            message = await websocket.receive()
            if message.get("type") == "websocket.disconnect":
                break
            frame = message.get("bytes")
            if frame:
                await agent_node_manager.on_tunnel_frame(agent_id, frame)
                continue
            text = message.get("text")
            if not text:
                continue
            if text == "ping":
                await websocket.send_text("pong")
                continue
            try:
                msg = json.loads(text)
            except json.JSONDecodeError:
                continue
            msg_type = msg.get("type")
            data = msg.get("data") or {}
            redis = websocket.app.state.redis

            if msg_type == "device_sync":
                try:
                    devices = [
                        DiscoveredDeviceItem.model_validate(d) for d in (data.get("devices") or [])
                    ]
                    body = AgentHeartbeatBody(
                        status="online",
                        metrics=data.get("metrics") or {},
                        devices=devices,
                    )
                    async with async_db_session() as db:
                        async with db.begin():
                            agent_row = await AppAgentService.resolve_agent_by_token(db, agent_token)
                            if agent_row:
                                synced = await AppAgentService.sync_from_node(db, redis, agent_row, body)
                                log.info(
                                    f"[app-agent] device_sync agent_id={agent_id} "
                                    f"reported={len(devices)} synced={len(synced.get('syncedDevices') or [])}"
                                )
                except Exception as exc:
                    log.exception(f"[app-agent] device_sync 处理失败 agent_id={agent_id}: {exc}")
            elif msg_type == "stream_started":
                await agent_node_manager.on_stream_started(agent_id, str(data.get("deviceId") or ""))
            elif msg_type == "stream_stopped":
                await agent_node_manager.on_stream_stopped(str(data.get("deviceId") or ""))
            elif msg_type == "stream_error":
                device_id = str(data.get("deviceId") or "")
                log.warning(
                    f"[app-agent] 设备 {device_id} 拉流失败: {data.get('message') or 'stream error'}"
                )
            elif msg_type == "screenshot":
                device_id = int(data.get("deviceId") or 0)
                if device_id:
                    await save_screenshot(
                        redis,
                        device_id,
                        str(data.get("image") or ""),
                        str(data.get("format") or "jpeg"),
                        str(data.get("error") or ""),
                    )
            elif msg_type == "app_list":
                device_id = int(data.get("deviceId") or 0)
                if device_id:
                    await save_app_list(redis, device_id, data.get("apps") or [])
            elif msg_type == "install_result":
                device_id = int(data.get("deviceId") or 0)
                request_id = str(data.get("requestId") or "")
                if device_id and request_id:
                    await save_install_result(
                        redis,
                        device_id,
                        request_id,
                        {
                            "ok": bool(data.get("ok")),
                            "message": data.get("message") or "",
                            "output": data.get("output") or "",
                        },
                    )
            elif msg_type == "shell_result":
                device_id = int(data.get("deviceId") or 0)
                request_id = str(data.get("requestId") or "")
                if device_id and request_id:
                    await save_shell_result(
                        redis,
                        device_id,
                        request_id,
                        {
                            "stdout": data.get("stdout") or "",
                            "stderr": data.get("stderr") or "",
                            "exitCode": data.get("exitCode"),
                            "error": data.get("error") or "",
                        },
                    )
            elif msg_type == "adb_result":
                device_id = int(data.get("deviceId") or 0)
                request_id = str(data.get("requestId") or "")
                if device_id and request_id:
                    await save_adb_result(
                        redis,
                        device_id,
                        request_id,
                        {
                            "stdout": data.get("stdout") or "",
                            "stderr": data.get("stderr") or "",
                            "exitCode": data.get("exitCode"),
                            "error": data.get("error") or "",
                        },
                    )
            elif msg_type == "perf_result":
                device_id = int(data.get("deviceId") or 0)
                request_id = str(data.get("requestId") or "")
                if device_id and request_id:
                    await save_perf_result(
                        redis,
                        device_id,
                        request_id,
                        {
                            "ok": bool(data.get("ok")),
                            "packageName": data.get("packageName") or "",
                            "pssKb": data.get("pssKb"),
                            "cpuPercent": data.get("cpuPercent"),
                            "rawMeminfo": data.get("rawMeminfo") or "",
                            "error": data.get("error") or "",
                        },
                    )
            elif msg_type == "logcat_started":
                device_id = int(data.get("deviceId") or 0)
                if device_id:
                    await save_logcat_state(redis, device_id, {"running": True})
            elif msg_type == "logcat_batch":
                device_id = int(data.get("deviceId") or 0)
                if device_id:
                    await append_logcat_lines(redis, device_id, data.get("lines") or [])
    except WebSocketDisconnect:
        pass
    finally:
        await agent_node_manager.unregister_node(agent_id, websocket)
