# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from fastapi import APIRouter, Request
from fastapi.responses import JSONResponse
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

HealthRouter = APIRouter(route_class=OperationLogRoute, prefix="/health", tags=["健康检查"])


@HealthRouter.get(
    "",
    summary="健康检查",
    description="返回服务存活状态",
    response_model=ResponseSchema[dict],
)
async def health_controller(request: Request) -> JSONResponse:
    return SuccessResponse(data={"status": "ok"}, msg="healthy")
