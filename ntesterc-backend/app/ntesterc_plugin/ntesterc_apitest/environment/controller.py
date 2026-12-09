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
    ApiAutoEnvironmentCreateSchema,
    ApiAutoEnvironmentOutSchema,
    ApiAutoEnvironmentQueryParam,
    ApiAutoEnvironmentUpdateSchema,
)
from .service import ApiAutoEnvironmentService

ApiAutoEnvironmentRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/environment",
    tags=["运行环境"],
)


@ApiAutoEnvironmentRouter.get(
    "/detail/{id}",
    summary="环境详情",
    response_model=ResponseSchema[ApiAutoEnvironmentOutSchema],
)
async def get_api_auto_environment_detail_controller(
    id: Annotated[int, Path(description="环境ID")],
    auth: Annotated[
        AuthSchema, Depends(AuthPermission(["ntesterc_apitest:environment:detail"]))
    ],
) -> JSONResponse:
    result = await ApiAutoEnvironmentService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取环境详情成功")


@ApiAutoEnvironmentRouter.get(
    "/list",
    summary="环境列表",
    response_model=ResponseSchema[list[ApiAutoEnvironmentOutSchema]],
)
async def get_api_auto_environment_list_controller(
    search: Annotated[ApiAutoEnvironmentQueryParam, Depends()],
    auth: Annotated[
        AuthSchema, Depends(AuthPermission(["ntesterc_apitest:environment:query"]))
    ],
) -> JSONResponse:
    result = await ApiAutoEnvironmentService.get_list_service(auth=auth, search=search)
    log.info("查询环境列表成功")
    return SuccessResponse(data=result, msg="查询环境列表成功")


@ApiAutoEnvironmentRouter.get(
    "/page",
    summary="环境分页",
    response_model=ResponseSchema[list[ApiAutoEnvironmentOutSchema]],
)
async def get_api_auto_environment_page_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ApiAutoEnvironmentQueryParam, Depends()],
    auth: Annotated[
        AuthSchema, Depends(AuthPermission(["ntesterc_apitest:environment:query"]))
    ],
) -> JSONResponse:
    result = await ApiAutoEnvironmentService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    return SuccessResponse(data=result, msg="查询环境分页成功")


@ApiAutoEnvironmentRouter.post(
    "/create",
    summary="创建环境",
    response_model=ResponseSchema[ApiAutoEnvironmentOutSchema],
)
async def create_api_auto_environment_controller(
    data: ApiAutoEnvironmentCreateSchema,
    auth: Annotated[
        AuthSchema, Depends(AuthPermission(["ntesterc_apitest:environment:create"]))
    ],
) -> JSONResponse:
    result = await ApiAutoEnvironmentService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建环境成功")


@ApiAutoEnvironmentRouter.put(
    "/update/{id}",
    summary="更新环境",
    response_model=ResponseSchema[ApiAutoEnvironmentOutSchema],
)
async def update_api_auto_environment_controller(
    id: Annotated[int, Path(description="环境ID")],
    data: ApiAutoEnvironmentUpdateSchema,
    auth: Annotated[
        AuthSchema, Depends(AuthPermission(["ntesterc_apitest:environment:update"]))
    ],
) -> JSONResponse:
    result = await ApiAutoEnvironmentService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新环境成功")


@ApiAutoEnvironmentRouter.delete(
    "/delete",
    summary="删除环境",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_environment_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[
        AuthSchema, Depends(AuthPermission(["ntesterc_apitest:environment:delete"]))
    ],
) -> JSONResponse:
    await ApiAutoEnvironmentService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除环境成功")
