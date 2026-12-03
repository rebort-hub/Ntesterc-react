# -*- coding: utf-8 -*-
# @author: ntesterc

from collections.abc import AsyncGenerator
import logging
import mimetypes
from contextlib import asynccontextmanager
from typing import Any

from fastapi import Depends, FastAPI
from fastapi.openapi.docs import (
    get_redoc_html,
    get_swagger_ui_html,
    get_swagger_ui_oauth2_redirect_html,
)
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi_limiter import FastAPILimiter
from fastapi_limiter.depends import RateLimiter, WebSocketRateLimiter

from app.config.setting import settings
from app.core.docs import get_custom_ui_html
from app.core.exceptions import handle_exception
from app.core.http_limit import http_limit_callback, ws_limit_callback
from app.core.logger import log
from app.utils.common_util import import_module, import_modules_async
from app.utils.console import console_close, console_run

from .initialize import InitializeData

mimetypes.add_type("application/javascript", ".js")
mimetypes.add_type("text/javascript", ".mjs")
mimetypes.add_type("text/css", ".css")
mimetypes.add_type("application/json", ".json")


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[Any, Any]:
    """
    自定义 FastAPI 应用生命周期。

    参数:
    - app (FastAPI): FastAPI 应用实例。

    返回:
    - AsyncGenerator[Any, Any]: 生命周期上下文生成器。
    """
    from app.api.v1.ntesterc_system.dict.service import DictDataService
    from app.api.v1.ntesterc_system.params.service import ParamsService
    from app.core.ap_scheduler import SchedulerUtil

    try:
        await InitializeData().init_db()
        log.info(f"✅ {settings.DATABASE_TYPE}数据库初始化完成")
        await import_modules_async(
            modules=settings.EVENT_LIST, desc="全局事件", app=app, status=True
        )
        log.info("✅ 全局事件模块加载完成")
        await ParamsService().init_config_service(redis=app.state.redis)
        log.info("✅ Redis系统配置初始化完成")
        await DictDataService().init_dict_service(redis=app.state.redis)
        log.info("✅ Redis数据字典初始化完成")
        await SchedulerUtil.init_scheduler(redis=app.state.redis)
        log.info("✅ 定时任务调度器初始化完成")
        await FastAPILimiter.init(
            redis=app.state.redis,
            prefix=settings.REQUEST_LIMITER_REDIS_PREFIX,
            http_callback=http_limit_callback,
            ws_callback=ws_limit_callback,
        )
        log.info("✅ 请求限流器初始化完成")

        # 导入并显示最终的启动信息面板
        from app.common.enums import EnvironmentEnum

        try:
            console_run(
                host=settings.SERVER_HOST,
                port=settings.SERVER_PORT,
                reload=settings.ENVIRONMENT == EnvironmentEnum.DEV,
                database_ready=True,
                redis_ready=True,
                scheduler_ready=SchedulerUtil.is_running(),
                limiter_ready=True,
            )
        except UnicodeEncodeError:
            log.warning("终端编码不支持 emoji，已跳过启动面板输出")

    except Exception as e:
        log.error(f"❌ 应用初始化失败: {e!s}")
        raise SystemExit(1)

    yield

    try:
        await SchedulerUtil.shutdown(wait=False)
        log.info("✅ 定时任务调度器已关闭")
        try:
            from app.plugin.ntesterc_ai.ai_ragflow.service import close_ragflow_service_singleton

            await close_ragflow_service_singleton()
            log.info("✅ RAGFlow客户端已关闭")
        except Exception:
            pass
        await FastAPILimiter.close()
        log.info("✅ 请求限制器已关闭")
        await import_modules_async(modules=settings.EVENT_LIST, desc="全局事件", app=app, status=False)
        log.info("✅ 全局事件模块卸载完成")
        console_close()

    except Exception as e:
        log.error(f"❌ 应用关闭过程中发生错误: {e!s}")


def register_middlewares(app: FastAPI) -> None:
    """
    注册全局中间件。

    参数:
    - app (FastAPI): FastAPI 应用实例。

    返回:
    - None
    """
    for middleware in settings.MIDDLEWARE_LIST[::-1]:
        if not middleware:
            continue
        middleware = import_module(middleware, desc="中间件")
        app.add_middleware(middleware)


def register_exceptions(app: FastAPI) -> None:
    """
    统一注册异常处理器。

    参数:
    - app (FastAPI): FastAPI 应用实例。

    返回:
    - None
    """
    handle_exception(app)


def register_routers(app: FastAPI) -> None:
    """
    注册根路由。

    参数:
    - app (FastAPI): FastAPI 应用实例。

    返回:
    - None
    """
    from app.api.v1.ntesterc_application import application_router
    from app.api.v1.ntesterc_common import common_router
    from app.api.v1.ntesterc_monitor import monitor_router
    from app.api.v1.ntesterc_system import system_router

    app.include_router(
        common_router,
        dependencies=[Depends(RateLimiter(times=settings.REQUEST_LIMITER_TIMES, seconds=settings.REQUEST_LIMITER_SECONDS))],
    )
    app.include_router(
        application_router,
        dependencies=[Depends(RateLimiter(times=settings.REQUEST_LIMITER_TIMES, seconds=settings.REQUEST_LIMITER_SECONDS))],
    )
    app.include_router(
        system_router,
        dependencies=[Depends(RateLimiter(times=settings.REQUEST_LIMITER_TIMES, seconds=settings.REQUEST_LIMITER_SECONDS))],
    )
    app.include_router(
        monitor_router,
        dependencies=[Depends(RateLimiter(times=settings.REQUEST_LIMITER_TIMES, seconds=settings.REQUEST_LIMITER_SECONDS))],
    )

    # WebSocket 旧版 AI 助手（按需注册，与 plugin/init_app 一致，避免启动期强依赖可选包）
    try:
        from app.plugin.ntesterc_ai.chat.ws import WS_AI

        app.include_router(
            router=WS_AI,
            dependencies=[
                Depends(
                    WebSocketRateLimiter(
                        times=settings.REQUEST_LIMITER_WS_TIMES,
                        seconds=settings.REQUEST_LIMITER_WS_SECONDS,
                    )
                )
            ],
        )
    except ImportError as exc:
        log.warning("WebSocket AI 聊天路由未注册: %s", exc)

    # UI Agent 实时预览 WebSocket（不走 HTTP 限流，避免升级 403/500）
    try:
        from fastapi import APIRouter as FastAPIRouter

        from app.plugin.ntesterc_uitest.agent.runtime.ws_preview import UiAgentPreviewRouter

        ui_agent_preview_container = FastAPIRouter(prefix="/uitest")
        ui_agent_preview_container.include_router(UiAgentPreviewRouter)
        app.include_router(ui_agent_preview_container)
        from app.plugin.ntesterc_uitest.recorder.ws_embed_preview import UiRecorderPreviewRouter

        ui_agent_preview_container.include_router(UiRecorderPreviewRouter)
        log.info("✅ UI Agent 实时预览 WebSocket 已注册")
    except ImportError as exc:
        log.warning("UI Agent 实时预览 WebSocket 未注册: %s", exc)

    # APP 设备推流节点 WebSocket（/apptest，不走 HTTP 限流）
    try:
        from fastapi import APIRouter as FastAPIRouter

        from app.plugin.ntesterc_apptest.agent.ws_node import AppAgentNodeWsRouter
        from app.plugin.ntesterc_apptest.agent.ws_preview import AppAgentPreviewWsRouter

        app_agent_ws = FastAPIRouter(prefix="/apptest")
        app_agent_ws.include_router(AppAgentNodeWsRouter)
        app_agent_ws.include_router(AppAgentPreviewWsRouter)
        app.include_router(app_agent_ws)
        log.info("✅ APP 设备推流 WebSocket 已注册")
    except ImportError as exc:
        log.warning("APP 设备推流 WebSocket 未注册: %s", exc)

    # 先将动态路由注册到应用，使用速率限制器
    from app.core.discover import get_dynamic_router

    # 获取动态路由实例
    app.include_router(
        router=get_dynamic_router(),
        dependencies=[Depends(RateLimiter(times=settings.REQUEST_LIMITER_TIMES, seconds=settings.REQUEST_LIMITER_SECONDS))],
    )


def register_files(app: FastAPI) -> None:
    """
    注册静态资源挂载和文件相关配置。

    参数:
    - app (FastAPI): FastAPI 应用实例。

    返回:
    - None
    """
    # 挂载静态文件目录
    if settings.STATIC_ENABLE:
        # 确保静态资源根目录存在
        settings.STATIC_ROOT.mkdir(parents=True, exist_ok=True)
        app.mount(
            path=settings.STATIC_URL,
            app=StaticFiles(directory=settings.STATIC_ROOT),
            name=settings.STATIC_DIR,
        )


def reset_api_docs(app: FastAPI) -> None:
    """
    使用本地静态资源自定义 API 文档页面（Swagger UI 与 ReDoc）。

    参数:
    - app (FastAPI): FastAPI 应用实例。

    返回:
    - None
    """

    @app.get(str(app.swagger_ui_oauth2_redirect_url), include_in_schema=False)
    async def swagger_ui_redirect():
        return get_swagger_ui_oauth2_redirect_html()

    @app.get(settings.DOCS_URL, include_in_schema=False)
    async def custom_swagger_ui_html() -> HTMLResponse:
        return get_swagger_ui_html(
            openapi_url=str(app.root_path) + str(app.openapi_url),
            title=app.title + " - Swagger UI",
            oauth2_redirect_url=app.swagger_ui_oauth2_redirect_url,
            swagger_js_url=settings.SWAGGER_JS_URL,
            swagger_css_url=settings.SWAGGER_CSS_URL,
            swagger_favicon_url=settings.FAVICON_URL,
        )

    @app.get(settings.REDOC_URL, include_in_schema=False)
    async def custom_redoc_html():
        return get_redoc_html(
            openapi_url=str(app.root_path) + str(app.openapi_url),
            title=app.title + " - ReDoc",
            redoc_js_url=settings.REDOC_JS_URL,
            redoc_favicon_url=settings.FAVICON_URL,
        )

    @app.get(settings.LJDOC_URL, include_in_schema=False)
    async def custom_ui_html():
        return get_custom_ui_html(
            openapi_url=str(app.root_path) + str(app.openapi_url),
            title=app.title + " - LangJin UI",
            swagger_js_url=settings.CUSTOM_JS_URL,
            swagger_css_url=settings.CUSTOM_CSS_URL,
            swagger_favicon_url=settings.FAVICON_URL
        )


def register_mcp(app: FastAPI) -> None:
    if not settings.MCP_ENABLE:
        return None

    try:
        from fastmcp import FastMCP
        from fastmcp.server.http import create_base_app, create_sse_app
        from fastmcp.server.openapi import HTTPRoute, MCPType
    except ImportError:
        log.warning("⚠️ MCP 已启用但未安装 fastmcp，跳过 MCP 注册")
        return None

    def _mcp_route_map_fn(route: HTTPRoute, default_type: MCPType) -> MCPType:
        include_operations = set(settings.MCP_INCLUDE_OPERATIONS or [])
        if not include_operations:
            return default_type
        return MCPType.TOOL if route.operation_id in include_operations else MCPType.EXCLUDE

    logging.getLogger("fastmcp").setLevel(logging.ERROR)

    mcp = FastMCP.from_fastapi(
        app=app,
        name=f"{settings.TITLE} MCP",
        route_map_fn=_mcp_route_map_fn,
    )

    mcp_http_app = mcp.http_app(path="/mcp")
    mcp_sse_app = create_sse_app(
        server=mcp,
        sse_path="/sse",
        message_path="/messages/",
    )
    mcp_app = create_base_app(
        routes=[*mcp_http_app.router.routes, *mcp_sse_app.router.routes],
        middleware=[],
        lifespan=mcp_http_app.lifespan,
    )

    original_lifespan = app.router.lifespan_context

    @asynccontextmanager
    async def combined_lifespan(_: FastAPI):
        async with original_lifespan(app):
            async with mcp_app.lifespan(mcp_app):
                yield

    app.router.lifespan_context = combined_lifespan
    app.mount("/", mcp_app)
    app.state.mcp = mcp
    return None
