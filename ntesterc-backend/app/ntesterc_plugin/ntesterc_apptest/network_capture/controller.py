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
    AppNetworkCaptureCreateSchema,
    AppNetworkCaptureOutSchema,
    AppNetworkCaptureQueryParam,
    AppNetworkCaptureUpdateSchema,
)
from .service import AppNetworkCaptureService

AppNetworkCaptureRouter = APIRouter(route_class=OperationLogRoute, prefix="/network-capture", tags=["APP网络抓包"])


@AppNetworkCaptureRouter.get(
    "/detail/{id}",
    summary="抓包会话详情",
    response_model=ResponseSchema[AppNetworkCaptureOutSchema],
)
async def get_network_capture_detail_controller(
    id: Annotated[int, Path(description="抓包会话ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:network_capture:detail"]))],
) -> JSONResponse:
    result = await AppNetworkCaptureService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取抓包会话详情成功")


@AppNetworkCaptureRouter.get(
    "/list",
    summary="抓包会话列表",
    response_model=ResponseSchema[list[AppNetworkCaptureOutSchema]],
)
async def get_network_capture_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppNetworkCaptureQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:network_capture:query"]))],
) -> JSONResponse:
    result = await AppNetworkCaptureService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询抓包会话列表成功")
    return SuccessResponse(data=result, msg="查询抓包会话列表成功")


@AppNetworkCaptureRouter.post(
    "/create",
    summary="创建抓包会话",
    response_model=ResponseSchema[AppNetworkCaptureOutSchema],
)
async def create_network_capture_controller(
    data: AppNetworkCaptureCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:network_capture:create"]))],
) -> JSONResponse:
    result = await AppNetworkCaptureService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建抓包会话成功")


@AppNetworkCaptureRouter.put(
    "/update/{id}",
    summary="更新抓包会话",
    response_model=ResponseSchema[AppNetworkCaptureOutSchema],
)
async def update_network_capture_controller(
    id: Annotated[int, Path(description="抓包会话ID")],
    data: AppNetworkCaptureUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:network_capture:update"]))],
) -> JSONResponse:
    result = await AppNetworkCaptureService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新抓包会话成功")


@AppNetworkCaptureRouter.delete(
    "/delete",
    summary="删除抓包会话",
    response_model=ResponseSchema[None],
)
async def delete_network_capture_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:network_capture:delete"]))],
) -> JSONResponse:
    await AppNetworkCaptureService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除抓包会话成功")


@AppNetworkCaptureRouter.post(
    "/start/{id}",
    summary="开始抓包",
)
async def start_network_capture_controller(
    id: Annotated[int, Path(description="抓包会话ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:network_capture:start"]))],
) -> JSONResponse:
    result = await AppNetworkCaptureService.start_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="抓包已开始")


@AppNetworkCaptureRouter.post(
    "/stop/{id}",
    summary="停止抓包",
)
async def stop_network_capture_controller(
    id: Annotated[int, Path(description="抓包会话ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:network_capture:stop"]))],
) -> JSONResponse:
    result = await AppNetworkCaptureService.stop_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="抓包已停止")
