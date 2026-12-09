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
    AppLaunchTimeCreateSchema,
    AppLaunchTimeOutSchema,
    AppLaunchTimeQueryParam,
    AppLaunchTimeUpdateSchema,
)
from .service import AppLaunchTimeService

AppLaunchTimeRouter = APIRouter(route_class=OperationLogRoute, prefix="/launch-time", tags=["APP启动耗时"])


@AppLaunchTimeRouter.get(
    "/detail/{id}",
    summary="启动耗时记录详情",
    response_model=ResponseSchema[AppLaunchTimeOutSchema],
)
async def get_launch_time_detail_controller(
    id: Annotated[int, Path(description="启动耗时记录ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:launch_time:detail"]))],
) -> JSONResponse:
    result = await AppLaunchTimeService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取启动耗时记录详情成功")


@AppLaunchTimeRouter.get(
    "/list",
    summary="启动耗时记录列表",
    response_model=ResponseSchema[list[AppLaunchTimeOutSchema]],
)
async def get_launch_time_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppLaunchTimeQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:launch_time:query"]))],
) -> JSONResponse:
    result = await AppLaunchTimeService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询启动耗时记录列表成功")
    return SuccessResponse(data=result, msg="查询启动耗时记录列表成功")


@AppLaunchTimeRouter.post(
    "/create",
    summary="创建启动耗时记录",
    response_model=ResponseSchema[AppLaunchTimeOutSchema],
)
async def create_launch_time_controller(
    data: AppLaunchTimeCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:launch_time:create"]))],
) -> JSONResponse:
    result = await AppLaunchTimeService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建启动耗时记录成功")


@AppLaunchTimeRouter.put(
    "/update/{id}",
    summary="更新启动耗时记录",
    response_model=ResponseSchema[AppLaunchTimeOutSchema],
)
async def update_launch_time_controller(
    id: Annotated[int, Path(description="启动耗时记录ID")],
    data: AppLaunchTimeUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:launch_time:update"]))],
) -> JSONResponse:
    result = await AppLaunchTimeService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新启动耗时记录成功")


@AppLaunchTimeRouter.delete(
    "/delete",
    summary="删除启动耗时记录",
    response_model=ResponseSchema[None],
)
async def delete_launch_time_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:launch_time:delete"]))],
) -> JSONResponse:
    await AppLaunchTimeService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除启动耗时记录成功")
