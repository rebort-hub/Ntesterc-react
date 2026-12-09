# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    AppPerformanceCreateSchema,
    AppPerformanceOutSchema,
    AppPerformanceQueryParam,
    AppPerformanceUpdateSchema,
)
from .service import AppPerformanceService

AppPerformanceRouter = APIRouter(route_class=OperationLogRoute, prefix="/performance", tags=["APP性能"])


@AppPerformanceRouter.get(
    "/detail/{id}",
    summary="性能会话详情",
    response_model=ResponseSchema[AppPerformanceOutSchema],
)
async def get_performance_detail_controller(
    id: Annotated[int, Path(description="性能会话ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:performance:detail"]))],
) -> JSONResponse:
    result = await AppPerformanceService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取性能会话详情成功")


@AppPerformanceRouter.get(
    "/list",
    summary="性能会话列表",
    response_model=ResponseSchema[list[AppPerformanceOutSchema]],
)
async def get_performance_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppPerformanceQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:performance:query"]))],
) -> JSONResponse:
    result = await AppPerformanceService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询性能会话列表成功")
    return SuccessResponse(data=result, msg="查询性能会话列表成功")


@AppPerformanceRouter.post(
    "/create",
    summary="创建性能会话",
    response_model=ResponseSchema[AppPerformanceOutSchema],
)
async def create_performance_controller(
    data: AppPerformanceCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:performance:create"]))],
) -> JSONResponse:
    result = await AppPerformanceService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建性能会话成功")


@AppPerformanceRouter.put(
    "/update/{id}",
    summary="更新性能会话",
    response_model=ResponseSchema[AppPerformanceOutSchema],
)
async def update_performance_controller(
    id: Annotated[int, Path(description="性能会话ID")],
    data: AppPerformanceUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:performance:update"]))],
) -> JSONResponse:
    result = await AppPerformanceService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新性能会话成功")


@AppPerformanceRouter.delete(
    "/delete",
    summary="删除性能会话",
    response_model=ResponseSchema[None],
)
async def delete_performance_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:performance:delete"]))],
) -> JSONResponse:
    await AppPerformanceService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除性能会话成功")


@AppPerformanceRouter.post(
    "/start/{id}",
    summary="开始性能监控",
)
async def start_performance_controller(
    id: Annotated[int, Path(description="性能会话ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:performance:start"]))],
) -> JSONResponse:
    result = await AppPerformanceService.start_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="性能监控已开始")


@AppPerformanceRouter.post(
    "/sample/{id}",
    summary="采集性能样本",
)
async def sample_performance_controller(
    id: Annotated[int, Path(description="性能会话ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:performance:sample"]))],
) -> JSONResponse:
    result = await AppPerformanceService.sample_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="性能采样成功")


@AppPerformanceRouter.post(
    "/stop/{id}",
    summary="停止性能监控",
)
async def stop_performance_controller(
    id: Annotated[int, Path(description="性能会话ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:performance:stop"]))],
) -> JSONResponse:
    result = await AppPerformanceService.stop_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="性能监控已停止")
