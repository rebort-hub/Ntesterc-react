# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_system.auth.schema import AuthSchema
from app.common.response import ResponseSchema, SuccessResponse
from app.core.base_params import PaginationQueryParam
from app.core.dependencies import AuthPermission
from app.core.logger import log
from app.core.router_class import OperationLogRoute

from .schema import (
    ApiAutoRunLogCreateSchema,
    ApiAutoRunLogOutSchema,
    ApiAutoRunLogQueryParam,
    ApiAutoRunLogUpdateSchema,
)
from .service import ApiAutoRunLogService

ApiAutoRunLogRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/run-log",
    tags=["执行记录"],
)


@ApiAutoRunLogRouter.get(
    "/detail/{id}",
    summary="执行记录详情",
    response_model=ResponseSchema[ApiAutoRunLogOutSchema],
)
async def get_api_auto_run_log_detail_controller(
    id: Annotated[int, Path(description="记录ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_log:detail"]))],
) -> JSONResponse:
    result = await ApiAutoRunLogService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取执行记录详情成功")


@ApiAutoRunLogRouter.get(
    "/list",
    summary="执行记录列表",
    response_model=ResponseSchema[list[ApiAutoRunLogOutSchema]],
)
async def get_api_auto_run_log_list_controller(
    search: Annotated[ApiAutoRunLogQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_log:query"]))],
) -> JSONResponse:
    result = await ApiAutoRunLogService.get_list_service(auth=auth, search=search)
    log.info("查询执行记录列表成功")
    return SuccessResponse(data=result, msg="查询执行记录列表成功")


@ApiAutoRunLogRouter.get(
    "/page",
    summary="执行记录分页",
    response_model=ResponseSchema[list[ApiAutoRunLogOutSchema]],
)
async def get_api_auto_run_log_page_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ApiAutoRunLogQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_log:query"]))],
) -> JSONResponse:
    result = await ApiAutoRunLogService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    return SuccessResponse(data=result, msg="查询执行记录分页成功")


@ApiAutoRunLogRouter.post(
    "/create",
    summary="创建执行记录",
    response_model=ResponseSchema[ApiAutoRunLogOutSchema],
)
async def create_api_auto_run_log_controller(
    data: ApiAutoRunLogCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_log:create"]))],
) -> JSONResponse:
    result = await ApiAutoRunLogService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建执行记录成功")


@ApiAutoRunLogRouter.put(
    "/update/{id}",
    summary="更新执行记录",
    response_model=ResponseSchema[ApiAutoRunLogOutSchema],
)
async def update_api_auto_run_log_controller(
    id: Annotated[int, Path(description="记录ID")],
    data: ApiAutoRunLogUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_log:update"]))],
) -> JSONResponse:
    result = await ApiAutoRunLogService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新执行记录成功")


@ApiAutoRunLogRouter.delete(
    "/delete",
    summary="删除执行记录",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_run_log_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_log:delete"]))],
) -> JSONResponse:
    await ApiAutoRunLogService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除执行记录成功")
