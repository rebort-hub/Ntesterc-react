# -*- coding: utf-8 -*-
# @author: ntesterc

'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from __future__ import annotations
from collections.abc import Sequence
from fastapi import APIRouter, Depends, FastAPI
from app.ntesterc_core.ntesterc_logging import log


def register_websockets(app: FastAPI, ws_rate_deps: Sequence | None = None) -> None:

    deps = list(ws_rate_deps or [])

    try:
        from app.ntesterc_plugin.ntesterc_ai.chat.ws import WS_AI

        app.include_router(router=WS_AI, dependencies=deps)
    except ImportError as exc:
        log.warning("WebSocket AI 聊天路由未注册: %s", exc)

    try:
        from app.ntesterc_plugin.ntesterc_uitest.agent.runtime.ws_preview import (
            UiAgentPreviewRouter,
        )
        from app.ntesterc_plugin.ntesterc_uitest.recorder.ws_embed_preview import (
            UiRecorderPreviewRouter,
        )

        ui_ws = APIRouter(prefix="/uitest")
        ui_ws.include_router(UiAgentPreviewRouter)
        ui_ws.include_router(UiRecorderPreviewRouter)
        app.include_router(ui_ws)
        log.info("✅ UI Agent 实时预览 WebSocket 已注册")
    except ImportError as exc:
        log.warning("UI Agent 实时预览 WebSocket 未注册: %s", exc)

    try:
        from app.ntesterc_plugin.ntesterc_apptest.agent.ws_node import AppAgentNodeWsRouter
        from app.ntesterc_plugin.ntesterc_apptest.agent.ws_preview import (
            AppAgentPreviewWsRouter,
        )

        app_ws = APIRouter(prefix="/apptest")
        app_ws.include_router(AppAgentNodeWsRouter)
        app_ws.include_router(AppAgentPreviewWsRouter)
        app.include_router(app_ws)
        log.info("✅ APP 设备推流 WebSocket 已注册")
    except ImportError as exc:
        log.warning("APP 设备推流 WebSocket 未注册: %s", exc)
