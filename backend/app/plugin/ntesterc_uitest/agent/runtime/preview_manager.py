# -*- coding: utf-8 -*-
"""本地 Agent 实时画面 WebSocket 连接管理。"""

from __future__ import annotations

from typing import Dict, Set

from fastapi import WebSocket


class AgentPreviewManager:
    def __init__(self) -> None:
        self._agents: Dict[str, WebSocket] = {}
        self._viewers: Dict[str, Set[WebSocket]] = {}

    async def connect_agent(self, agent_id: str, websocket: WebSocket) -> None:
        """注册 Agent 推流连接（调用前需已 websocket.accept）。"""
        old = self._agents.get(agent_id)
        if old is not None and old is not websocket:
            try:
                await old.close(code=4000, reason="replaced by new agent connection")
            except Exception:
                pass
        self._agents[agent_id] = websocket

    def disconnect_agent(self, agent_id: str, websocket: WebSocket) -> None:
        if self._agents.get(agent_id) is websocket:
            del self._agents[agent_id]

    async def connect_viewer(self, agent_id: str, websocket: WebSocket) -> None:
        """注册前端订阅连接（调用前需已 websocket.accept）。"""
        self._viewers.setdefault(agent_id, set()).add(websocket)

    def disconnect_viewer(self, agent_id: str, websocket: WebSocket) -> None:
        viewers = self._viewers.get(agent_id)
        if not viewers:
            return
        viewers.discard(websocket)
        if not viewers:
            del self._viewers[agent_id]

    async def broadcast_frame(self, agent_id: str, frame: bytes) -> int:
        viewers = list(self._viewers.get(agent_id, set()))
        if not viewers:
            return 0
        dead: Set[WebSocket] = set()
        for ws in viewers:
            try:
                await ws.send_bytes(frame)
            except Exception:
                dead.add(ws)
        for ws in dead:
            self.disconnect_viewer(agent_id, ws)
        return len(viewers) - len(dead)

    def viewer_count(self, agent_id: str) -> int:
        return len(self._viewers.get(agent_id, set()))

    def has_agent(self, agent_id: str) -> bool:
        return agent_id in self._agents


preview_manager = AgentPreviewManager()
