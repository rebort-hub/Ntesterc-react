# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

CacheRouter = APIRouter(route_class=OperationLogRoute, prefix="/cache", tags=["缓存监控"])


@CacheRouter.get(
    "",
    summary="缓存概览",
    description="返回缓存监控占位信息",
    response_model=ResponseSchema[dict],
    dependencies=[Depends(AuthPermission(["ntesterc_monitor:cache:query"]))],
)
async def cache_overview_controller(request: Request) -> JSONResponse:
    return SuccessResponse(data={"enabled": True, "items": []}, msg="ok")
