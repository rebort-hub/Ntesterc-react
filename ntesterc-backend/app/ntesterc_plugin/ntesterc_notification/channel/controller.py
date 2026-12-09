# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    NotificationChannelCreateSchema,
    NotificationChannelOutSchema,
    NotificationChannelQueryParam,
    NotificationChannelUpdateSchema,
)
from .service import NotificationChannelService

NotificationChannelRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/channel",
    tags=["通知渠道"],
)


@NotificationChannelRouter.get("/types", summary="渠道类型列表", response_model=ResponseSchema[list[dict]])
async def list_channel_types(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:channel:query"]))],
) -> JSONResponse:
    return SuccessResponse(data=await NotificationChannelService.list_channel_types_service(), msg="查询成功")


@NotificationChannelRouter.get("/list", summary="渠道列表", response_model=ResponseSchema[list[NotificationChannelOutSchema]])
async def list_channel(
    search: Annotated[NotificationChannelQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:channel:query"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await NotificationChannelService.get_list_service(auth, search),
        msg="查询成功",
    )


@NotificationChannelRouter.get("/detail/{id}", summary="渠道详情", response_model=ResponseSchema[NotificationChannelOutSchema])
async def detail_channel(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:channel:detail"]))],
) -> JSONResponse:
    return SuccessResponse(data=await NotificationChannelService.get_detail_service(auth, id), msg="获取成功")


@NotificationChannelRouter.post("/create", summary="创建渠道", response_model=ResponseSchema[NotificationChannelOutSchema])
async def create_channel(
    data: NotificationChannelCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:channel:create"]))],
) -> JSONResponse:
    return SuccessResponse(data=await NotificationChannelService.create_service(auth, data), msg="创建成功")


@NotificationChannelRouter.put("/update/{id}", summary="更新渠道", response_model=ResponseSchema[NotificationChannelOutSchema])
async def update_channel(
    id: Annotated[int, Path(description="ID")],
    data: NotificationChannelUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:channel:update"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await NotificationChannelService.update_service(auth, id, data),
        msg="更新成功",
    )


@NotificationChannelRouter.post("/test/{id}", summary="测试渠道", response_model=ResponseSchema[dict])
async def test_channel(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:channel:query"]))],
) -> JSONResponse:
    return SuccessResponse(data=await NotificationChannelService.test_channel_service(auth, id), msg="测试完成")


@NotificationChannelRouter.delete("/delete", summary="删除渠道", response_model=ResponseSchema[None])
async def delete_channel(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:channel:delete"]))],
) -> JSONResponse:
    await NotificationChannelService.delete_service(auth, ids)
    return SuccessResponse(msg="删除成功")
