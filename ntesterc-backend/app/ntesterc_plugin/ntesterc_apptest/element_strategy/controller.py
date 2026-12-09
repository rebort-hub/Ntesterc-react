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
    AppElementStrategyCreateSchema,
    AppElementStrategyOutSchema,
    AppElementStrategyQueryParam,
    AppElementStrategyUpdateSchema,
)
from .service import AppElementStrategyService

AppElementStrategyRouter = APIRouter(route_class=OperationLogRoute, prefix="/element-strategy", tags=["APP元素策略"])


@AppElementStrategyRouter.get(
    "/detail/{id}",
    summary="元素策略详情",
    response_model=ResponseSchema[AppElementStrategyOutSchema],
)
async def get_element_strategy_detail_controller(
    id: Annotated[int, Path(description="元素策略ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:element_strategy:detail"]))],
) -> JSONResponse:
    result = await AppElementStrategyService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取元素策略详情成功")


@AppElementStrategyRouter.get(
    "/list",
    summary="元素策略列表",
    response_model=ResponseSchema[list[AppElementStrategyOutSchema]],
)
async def get_element_strategy_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppElementStrategyQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:element_strategy:query"]))],
) -> JSONResponse:
    result = await AppElementStrategyService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询元素策略列表成功")
    return SuccessResponse(data=result, msg="查询元素策略列表成功")


@AppElementStrategyRouter.post(
    "/create",
    summary="创建元素策略",
    response_model=ResponseSchema[AppElementStrategyOutSchema],
)
async def create_element_strategy_controller(
    data: AppElementStrategyCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:element_strategy:create"]))],
) -> JSONResponse:
    result = await AppElementStrategyService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建元素策略成功")


@AppElementStrategyRouter.put(
    "/update/{id}",
    summary="更新元素策略",
    response_model=ResponseSchema[AppElementStrategyOutSchema],
)
async def update_element_strategy_controller(
    id: Annotated[int, Path(description="元素策略ID")],
    data: AppElementStrategyUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:element_strategy:update"]))],
) -> JSONResponse:
    result = await AppElementStrategyService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新元素策略成功")


@AppElementStrategyRouter.delete(
    "/delete",
    summary="删除元素策略",
    response_model=ResponseSchema[None],
)
async def delete_element_strategy_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:element_strategy:delete"]))],
) -> JSONResponse:
    await AppElementStrategyService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除元素策略成功")
