# -*- coding: utf-8 -*-
# @author: ntesterc
"""APP 设备实时画面 WebSocket 连接管理。"""

from __future__ import annotations

from typing import Dict, Set

from fastapi import WebSocket


class DevicePreviewManager:
    def __init__(self) -> None:
        self._viewers: Dict[str, Set[WebSocket]] = {}

    async def connect_viewer(self, device_id: str, websocket: WebSocket) -> None:
        self._viewers.setdefault(device_id, set()).add(websocket)

    def disconnect_viewer(self, device_id: str, websocket: WebSocket) -> None:
        viewers = self._viewers.get(device_id)
        if not viewers:
            return
        viewers.discard(websocket)
        if not viewers:
            del self._viewers[device_id]

    async def broadcast_frame(self, device_id: str, frame: bytes) -> int:
        viewers = list(self._viewers.get(device_id, set()))
        if not viewers:
            return 0
        dead: Set[WebSocket] = set()
        for ws in viewers:
            try:
                await ws.send_bytes(frame)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self.disconnect_viewer(device_id, ws)
        return len(viewers) - len(dead)

    def viewer_count(self, device_id: str) -> int:
        return len(self._viewers.get(device_id, set()))

    async def notify_agent_status(self, device_id: str, online: bool) -> None:
        """通知前端订阅者节点拉流状态变化。"""
        viewers = list(self._viewers.get(device_id, set()))
        if not viewers:
            return
        payload = {"type": "agent_status", "data": {"agentOnline": online}}
        dead: Set[WebSocket] = set()
        for ws in viewers:
            try:
                await ws.send_json(payload)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self.disconnect_viewer(device_id, ws)


device_preview_manager = DevicePreviewManager()
