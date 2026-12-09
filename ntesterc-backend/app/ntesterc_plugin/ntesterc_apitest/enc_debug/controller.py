# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoEncDebugCreateSchema,
    ApiAutoEncDebugOutSchema,
    ApiAutoEncDebugQueryParam,
    ApiAutoEncDebugUpdateSchema,
)
from .service import ApiAutoEncDebugService

ApiAutoEncDebugRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/enc-debug",
    tags=["加密接口调通"],
)


@ApiAutoEncDebugRouter.get(
    "/detail/{id}",
    summary="加密调通接口详情",
    response_model=ResponseSchema[ApiAutoEncDebugOutSchema],
)
async def get_api_auto_enc_debug_detail_controller(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:enc_debug:detail"]))],
) -> JSONResponse:
    result = await ApiAutoEncDebugService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取加密调通接口详情成功")


@ApiAutoEncDebugRouter.get(
    "/list",
    summary="加密调通接口列表",
    response_model=ResponseSchema[list[ApiAutoEncDebugOutSchema]],
)
async def list_api_auto_enc_debug_controller(
    search: Annotated[ApiAutoEncDebugQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:enc_debug:query"]))],
) -> JSONResponse:
    result = await ApiAutoEncDebugService.get_list_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询加密调通接口列表成功")


@ApiAutoEncDebugRouter.post(
    "/create",
    summary="创建加密调通接口",
    response_model=ResponseSchema[ApiAutoEncDebugOutSchema],
)
async def create_api_auto_enc_debug_controller(
    data: ApiAutoEncDebugCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:enc_debug:create"]))],
) -> JSONResponse:
    result = await ApiAutoEncDebugService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建加密调通接口成功")


@ApiAutoEncDebugRouter.put(
    "/update/{id}",
    summary="更新加密调通接口",
    response_model=ResponseSchema[ApiAutoEncDebugOutSchema],
)
async def update_api_auto_enc_debug_controller(
    id: Annotated[int, Path(description="ID")],
    data: ApiAutoEncDebugUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:enc_debug:update"]))],
) -> JSONResponse:
    result = await ApiAutoEncDebugService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新加密调通接口成功")


@ApiAutoEncDebugRouter.delete(
    "/delete",
    summary="删除加密调通接口",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_enc_debug_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:enc_debug:delete"]))],
) -> JSONResponse:
    await ApiAutoEncDebugService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除加密调通接口成功")
