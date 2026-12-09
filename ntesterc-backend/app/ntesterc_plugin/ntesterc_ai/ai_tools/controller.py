# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from redis import Redis

from app.ntesterc_common.ntesterc_response import SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission, redis_getter
from app.ntesterc_core.ntesterc_logging import log
from app.integrations.redis import RedisCURD
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute
from app.ntesterc_plugin.ntesterc_ai.ai_tools.service import AIToolsService, get_tools

AIToolsRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/ai_tools",
    tags=["内置工具管理"]
)


@AIToolsRouter.get(
    "/list",
    summary="内置工具列表",
    description="列出所有内置工具",
    dependencies=[Depends(AuthPermission())],
)
async def list_tools_controller(
        force_refresh: bool = False,
        redis: Redis = Depends(redis_getter),
) -> JSONResponse:
    result = await get_tools(True, redis)
    return SuccessResponse(data=result, msg="列出工具列表成功")