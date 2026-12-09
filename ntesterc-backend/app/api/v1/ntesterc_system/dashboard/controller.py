# -*- coding: utf-8 -*-
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from typing import Annotated
from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import get_current_user
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute
from .schema import LoginStatisticsOutSchema, LoginTrendOutSchema, OperationStatisticsOutSchema
from .service import DashboardService

DashboardRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/dashboard",
    tags=["工作台"],
)


@DashboardRouter.get(
    "/login-statistics",
    summary="获取登录统计数据",
    description="操作系统、浏览器、登录地区分布",
    response_model=ResponseSchema[LoginStatisticsOutSchema],
)
async def get_login_statistics_controller(
    auth: Annotated[AuthSchema, Depends(get_current_user)],
) -> JSONResponse:
    result = await DashboardService.get_login_statistics_service(auth=auth)
    log.info("获取登录统计数据成功")
    return SuccessResponse(data=result, msg="获取成功")


@DashboardRouter.get(
    "/login-trend",
    summary="获取登录趋势数据",
    description="近 7 天登录次数与内网登录次数",
    response_model=ResponseSchema[LoginTrendOutSchema],
)
async def get_login_trend_controller(
    auth: Annotated[AuthSchema, Depends(get_current_user)],
) -> JSONResponse:
    result = await DashboardService.get_login_trend_service(auth=auth)
    log.info("获取登录趋势数据成功")
    return SuccessResponse(data=result, msg="获取成功")


@DashboardRouter.get(
    "/operation-statistics",
    summary="获取操作统计数据",
    description="操作类型、模块分布与近 7 天趋势",
    response_model=ResponseSchema[OperationStatisticsOutSchema],
)
async def get_operation_statistics_controller(
    auth: Annotated[AuthSchema, Depends(get_current_user)],
) -> JSONResponse:
    result = await DashboardService.get_operation_statistics_service(auth=auth)
    log.info("获取操作统计数据成功")
    return SuccessResponse(data=result, msg="获取成功")
