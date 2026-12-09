# -*- coding: utf-8 -*-
# @author: ntesterc
"""设备云节点长连接管理（SQLAlchemy async + extra_config JSON）。"""

from __future__ import annotations

import asyncio
import json
from typing import Any

from fastapi import WebSocket
from sqlalchemy import select

from app.ntesterc_core.ntesterc_database import async_db_session
from app.ntesterc_core.ntesterc_logging import log

from ..device.model import AppDeviceModel
from .preview_manager import device_preview_manager
from .tunnel_protocol import unpack_tunnel_frame


def parse_device_extra(row: AppDeviceModel) -> dict[str, Any]:
    raw = row.extra_config
    if not raw:
        return {}
    if isinstance(raw, dict):
        return dict(raw)
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, dict) else {}
    except (json.JSONDecodeError, TypeError):
        return {}


def dump_device_extra(extra: dict[str, Any]) -> str:
    return json.dumps(extra, ensure_ascii=False)


def device_resolution(row: AppDeviceModel) -> str:
    info = row.device_info if isinstance(row.device_info, dict) else {}
    return str(info.get("display") or info.get("resolution") or "")


class AgentNodeManager:
    def __init__(self) -> None:
        self._nodes: dict[int, WebSocket] = {}
        self._streaming: dict[str, int] = {}  # device_id -> agent_id
        self._logged_first_frame: set[str] = set()
        self._lock = asyncio.Lock()

    def is_node_online(self, agent_id: int) -> bool:
        return agent_id in self._nodes

    async def _get_device(self, device_id: int | str) -> AppDeviceModel | None:
        async with async_db_session() as db:
            sql = select(AppDeviceModel).where(
                AppDeviceModel.id == int(device_id),
                AppDeviceModel.is_deleted == False,  # noqa: E712
            )
            result = await db.execute(sql)
            return result.scalar_one_or_none()

    async def is_device_node_online(self, device_id: str) -> bool:
        row = await self._get_device(device_id)
        if not row:
            return False
        agent_id = parse_device_extra(row).get("agentHostId")
        if not agent_id:
            return False
        return self.is_node_online(int(agent_id))

    def is_streaming(self, device_id: str) -> bool:
        return device_id in self._streaming

    async def register_node(self, agent_id: int, websocket: WebSocket) -> None:
        async with self._lock:
            old = self._nodes.get(agent_id)
            if old is not None and old is not websocket:
                try:
                    await old.close(code=4000, reason="replaced by new node connection")
                except Exception:
                    pass
            self._nodes[agent_id] = websocket
        log.info(f"[app-agent] 设备云节点已连接 agent_id={agent_id}")

    async def unregister_node(self, agent_id: int, websocket: WebSocket) -> None:
        stale: list[str] = []
        async with self._lock:
            if self._nodes.get(agent_id) is not websocket:
                return
            del self._nodes[agent_id]
            stale = [did for did, aid in self._streaming.items() if aid == agent_id]
            for did in stale:
                del self._streaming[did]
        for did in stale:
            await device_preview_manager.notify_agent_status(did, False)
        log.info(f"[app-agent] 设备云节点已断开 agent_id={agent_id}")

    async def disconnect_agent(self, agent_id: int) -> None:
        ws = self._nodes.get(agent_id)
        if not ws:
            return
        try:
            await ws.close(code=4002, reason="agent removed")
        except Exception:
            pass

    async def send_json(self, agent_id: int, payload: dict[str, Any]) -> bool:
        ws = self._nodes.get(agent_id)
        if not ws:
            return False
        try:
            await ws.send_json(payload)
            return True
        except Exception as exc:
            log.warning(f"[app-agent] 节点消息发送失败 agent_id={agent_id}: {exc}")
            return False

    async def dispatch_control(self, device: AppDeviceModel, command: dict[str, Any]) -> bool:
        agent_id = parse_device_extra(device).get("agentHostId")
        if not agent_id:
            return False
        return await self.send_json(
            int(agent_id),
            {
                "type": "control",
                "data": {
                    "udid": device.udid,
                    "platform": device.platform,
                    "command": command,
                },
            },
        )

    def _device_payload(self, device: AppDeviceModel, **extra: Any) -> dict[str, Any]:
        return {
            "deviceId": device.id,
            "udid": device.udid,
            "platform": device.platform,
            **extra,
        }

    async def _dispatch_device(self, device: AppDeviceModel, msg_type: str, **extra: Any) -> bool:
        agent_id = parse_device_extra(device).get("agentHostId")
        if not agent_id:
            return False
        return await self.send_json(int(agent_id), {"type": msg_type, "data": self._device_payload(device, **extra)})

    async def dispatch_screenshot(self, device: AppDeviceModel) -> bool:
        return await self._dispatch_device(device, "screenshot")

    async def dispatch_list_apps(self, device: AppDeviceModel) -> bool:
        return await self._dispatch_device(device, "list_apps")

    async def dispatch_install_app(
        self,
        device: AppDeviceModel,
        *,
        request_id: str,
        filename: str,
    ) -> bool:
        return await self._dispatch_device(
            device,
            "install_app",
            requestId=request_id,
            filename=filename,
        )

    async def dispatch_shell_exec(
        self,
        device: AppDeviceModel,
        *,
        request_id: str,
        command: str,
        timeout_ms: int,
    ) -> bool:
        return await self._dispatch_device(
            device,
            "shell_exec",
            requestId=request_id,
            command=command,
            timeoutMs=timeout_ms,
        )

    async def dispatch_adb_exec(
        self,
        device: AppDeviceModel,
        *,
        request_id: str,
        args: list[str],
        timeout_ms: int,
    ) -> bool:
        return await self._dispatch_device(
            device,
            "adb_exec",
            requestId=request_id,
            args=args,
            timeoutMs=timeout_ms,
        )

    async def dispatch_perf_sample(
        self,
        device: AppDeviceModel,
        *,
        request_id: str,
        package_name: str,
    ) -> bool:
        return await self._dispatch_device(
            device,
            "perf_sample",
            requestId=request_id,
            packageName=package_name,
        )

    async def dispatch_logcat_start(self, device: AppDeviceModel) -> bool:
        return await self._dispatch_device(device, "logcat_start")

    async def dispatch_logcat_stop(self, device: AppDeviceModel) -> bool:
        return await self._dispatch_device(device, "logcat_stop")

    async def request_stream(
        self, device_id: str, *, fps: float = 15.0, stream_mode: str | None = None
    ) -> bool:
        async with async_db_session() as db:
            sql = select(AppDeviceModel).where(
                AppDeviceModel.id == int(device_id),
                AppDeviceModel.is_deleted == False,  # noqa: E712
            )
            result = await db.execute(sql)
            row = result.scalar_one_or_none()
            if not row:
                log.warning(f"[app-agent] 拉流失败：设备 {device_id} 不存在")
                return False
            extra = parse_device_extra(row)
            agent_id = extra.get("agentHostId")
            if not agent_id:
                if len(self._nodes) == 1:
                    agent_id = next(iter(self._nodes.keys()))
                    log.info(f"[app-agent] 设备 {device_id} 未绑定 agent，使用在线节点 {agent_id}")
                else:
                    log.warning(f"[app-agent] 拉流失败：设备 {device_id} 未绑定 agent")
                    return False
            agent_id = int(agent_id)
            if not self.is_node_online(agent_id):
                log.warning(f"[app-agent] 拉流失败：agent {agent_id} 未在线 device={device_id}")
                return False
            mode = stream_mode or extra.get("streamMode") or "scrcpy"
            ok = await self.send_json(
                agent_id,
                {
                    "type": "start_stream",
                    "data": {
                        "deviceId": device_id,
                        "udid": row.udid,
                        "platform": row.platform,
                        "streamMode": mode,
                        "fps": fps,
                    },
                },
            )
            if ok:
                self._streaming[device_id] = agent_id
                dirty = False
                if extra.get("agentHostId") != agent_id:
                    extra = dict(extra)
                    extra["agentHostId"] = agent_id
                    dirty = True
                if mode and extra.get("streamMode") != mode:
                    extra = dict(extra)
                    extra["streamMode"] = mode
                    dirty = True
                if dirty:
                    row.extra_config = dump_device_extra(extra)
                    info = dict(row.device_info or {}) if isinstance(row.device_info, dict) else {}
                    info["streamMode"] = mode
                    row.device_info = info
                    await db.commit()
            return ok

    async def stop_stream(self, device_id: str) -> None:
        agent_id = self._streaming.pop(device_id, None)
        if not agent_id:
            return
        await self.send_json(agent_id, {"type": "stop_stream", "data": {"deviceId": device_id}})

    async def restart_stream(
        self, device_id: str, *, stream_mode: str, fps: float = 15.0
    ) -> bool:
        await self.stop_stream(device_id)
        return await self.request_stream(device_id, fps=fps, stream_mode=stream_mode)

    async def on_viewer_joined(
        self, device_id: str, *, fps: float = 15.0, stream_mode: str | None = None
    ) -> None:
        ok = await self.request_stream(device_id, fps=fps, stream_mode=stream_mode)
        if ok:
            await device_preview_manager.notify_agent_status(device_id, True)

    async def on_viewer_left(self, device_id: str) -> None:
        if device_preview_manager.viewer_count(device_id) > 0:
            return
        await self.stop_stream(device_id)
        online = await self.is_device_node_online(device_id)
        await device_preview_manager.notify_agent_status(device_id, online)

    async def on_stream_started(self, agent_id: int, device_id: str) -> None:
        self._streaming[device_id] = agent_id
        await device_preview_manager.notify_agent_status(device_id, True)

    async def on_stream_stopped(self, device_id: str) -> None:
        self._streaming.pop(device_id, None)
        online = await self.is_device_node_online(device_id)
        await device_preview_manager.notify_agent_status(device_id, online)

    async def on_tunnel_frame(self, agent_id: int, data: bytes) -> None:
        if isinstance(data, memoryview):
            data = data.tobytes()
        parsed = unpack_tunnel_frame(data)
        if not parsed:
            log.warning(f"[app-agent] 无效 tunnel 帧 agent_id={agent_id} len={len(data)}")
            return
        device_id, frame = parsed
        row = await self._get_device(device_id)
        if not row:
            log.warning(f"[app-agent] tunnel 帧设备不存在 device_id={device_id}")
            return
        bound = parse_device_extra(row).get("agentHostId")
        streaming_agent = self._streaming.get(device_id)
        if streaming_agent == agent_id:
            pass
        elif bound and int(bound) == agent_id:
            pass
        else:
            log.warning(
                f"[app-agent] 丢弃帧 device={device_id} bound={bound} "
                f"streaming={streaming_agent} from={agent_id}"
            )
            return
        self._streaming[device_id] = agent_id
        sent = await device_preview_manager.broadcast_frame(device_id, frame)
        key = f"{device_id}:{agent_id}"
        if sent > 0 and key not in self._logged_first_frame:
            self._logged_first_frame.add(key)
            log.info(f"[app-agent] 设备 {device_id} 首帧已转发给 {sent} 个观众")


agent_node_manager = AgentNodeManager()
