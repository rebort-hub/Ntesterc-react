# -*- coding: utf-8 -*-
# @author: ntesterc

'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from __future__ import annotations
from fastapi import APIRouter, Depends, FastAPI
from fastapi_limiter.depends import RateLimiter, WebSocketRateLimiter
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_logging import log


def _http_rate_deps() -> list:
    return [
        Depends(
            RateLimiter(
                times=settings.REQUEST_LIMITER_TIMES,
                seconds=settings.REQUEST_LIMITER_SECONDS,
            )
        )
    ]


def _ws_rate_deps() -> list:
    return [
        Depends(
            WebSocketRateLimiter(
                times=settings.REQUEST_LIMITER_WS_TIMES,
                seconds=settings.REQUEST_LIMITER_WS_SECONDS,
            )
        )
    ]


def register_http_routers(app: FastAPI) -> None:

    from app.api.v1.ntesterc_application import application_router
    from app.api.v1.ntesterc_common import common_router
    from app.api.v1.ntesterc_monitor import monitor_router
    from app.api.v1.ntesterc_system.router import system_router

    deps = _http_rate_deps()
    app.include_router(common_router, dependencies=deps)
    app.include_router(application_router, dependencies=deps)
    app.include_router(system_router, dependencies=deps)
    app.include_router(monitor_router, dependencies=deps)


def register_dynamic_routers(app: FastAPI) -> None:

    from app.ntesterc_core.ntesterc_discover import get_dynamic_router

    app.include_router(get_dynamic_router(), dependencies=_http_rate_deps())


def register_websocket_routers(app: FastAPI) -> None:

    try:
        from app.ntesterc_websocket.ntesterc_ws_router import register_websockets

        register_websockets(app, ws_rate_deps=_ws_rate_deps())
    except ImportError as exc:
        log.warning("WebSocket 路由包未就绪，回退到内联注册: %s", exc)
        _register_websockets_inline(app)


def _register_websockets_inline(app: FastAPI) -> None:

    try:
        from app.ntesterc_plugin.ntesterc_ai.chat.ws import WS_AI

        app.include_router(router=WS_AI, dependencies=_ws_rate_deps())
    except ImportError as exc:
        log.warning("WebSocket AI 聊天路由未注册: %s", exc)

    try:
        from fastapi import APIRouter as FastAPIRouter

        from app.ntesterc_plugin.ntesterc_uitest.agent.runtime.ws_preview import (
            UiAgentPreviewRouter,
        )
        from app.ntesterc_plugin.ntesterc_uitest.recorder.ws_embed_preview import (
            UiRecorderPreviewRouter,
        )

        ui_ws = FastAPIRouter(prefix="/uitest")
        ui_ws.include_router(UiAgentPreviewRouter)
        ui_ws.include_router(UiRecorderPreviewRouter)
        app.include_router(ui_ws)
        log.info("✅ UI Agent 实时预览 WebSocket 已注册")
    except ImportError as exc:
        log.warning("UI Agent 实时预览 WebSocket 未注册: %s", exc)

    try:
        from fastapi import APIRouter as FastAPIRouter

        from app.ntesterc_plugin.ntesterc_apptest.agent.ws_node import AppAgentNodeWsRouter
        from app.ntesterc_plugin.ntesterc_apptest.agent.ws_preview import (
            AppAgentPreviewWsRouter,
        )

        app_ws = FastAPIRouter(prefix="/apptest")
        app_ws.include_router(AppAgentNodeWsRouter)
        app_ws.include_router(AppAgentPreviewWsRouter)
        app.include_router(app_ws)
        log.info("✅ APP 设备推流 WebSocket 已注册")
    except ImportError as exc:
        log.warning("APP 设备推流 WebSocket 未注册: %s", exc)


def register_routers(app: FastAPI) -> None:
    register_http_routers(app)
    register_websocket_routers(app)
    register_dynamic_routers(app)
