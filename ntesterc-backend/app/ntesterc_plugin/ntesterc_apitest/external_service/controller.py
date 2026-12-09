# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoExternalServiceCreateSchema,
    ApiAutoExternalServiceOutSchema,
    ApiAutoExternalServiceQueryParam,
    ApiAutoExternalServiceUpdateSchema,
)
from .service import ApiAutoExternalServiceService

ApiAutoExternalServiceRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/external-service",
    tags=["外部服务"],
)


@ApiAutoExternalServiceRouter.get(
    "/detail/{id}",
    summary="外部服务详情",
    response_model=ResponseSchema[ApiAutoExternalServiceOutSchema],
)
async def get_api_auto_external_service_detail_controller(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:external_service:detail"]))],
) -> JSONResponse:
    result = await ApiAutoExternalServiceService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取外部服务详情成功")


@ApiAutoExternalServiceRouter.get(
    "/list",
    summary="外部服务列表",
    response_model=ResponseSchema[list[ApiAutoExternalServiceOutSchema]],
)
async def list_api_auto_external_service_controller(
    search: Annotated[ApiAutoExternalServiceQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:external_service:query"]))],
) -> JSONResponse:
    result = await ApiAutoExternalServiceService.get_list_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询外部服务列表成功")


@ApiAutoExternalServiceRouter.post(
    "/create",
    summary="创建外部服务",
    response_model=ResponseSchema[ApiAutoExternalServiceOutSchema],
)
async def create_api_auto_external_service_controller(
    data: ApiAutoExternalServiceCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:external_service:create"]))],
) -> JSONResponse:
    result = await ApiAutoExternalServiceService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建外部服务成功")


@ApiAutoExternalServiceRouter.put(
    "/update/{id}",
    summary="更新外部服务",
    response_model=ResponseSchema[ApiAutoExternalServiceOutSchema],
)
async def update_api_auto_external_service_controller(
    id: Annotated[int, Path(description="ID")],
    data: ApiAutoExternalServiceUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:external_service:update"]))],
) -> JSONResponse:
    result = await ApiAutoExternalServiceService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新外部服务成功")


@ApiAutoExternalServiceRouter.delete(
    "/delete",
    summary="删除外部服务",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_external_service_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:external_service:delete"]))],
) -> JSONResponse:
    await ApiAutoExternalServiceService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除外部服务成功")
