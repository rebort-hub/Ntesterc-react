# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path, Query, Request
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    AppExecutionCreateSchema,
    AppExecutionOutSchema,
    AppExecutionQueryParam,
    AppExecutionRunSchema,
    AppExecutionUpdateSchema,
)
from .service import AppExecutionService

AppExecutionRouter = APIRouter(route_class=OperationLogRoute, prefix="/execution", tags=["APP执行"])


@AppExecutionRouter.get(
    "/detail/{id}",
    summary="执行记录详情",
    response_model=ResponseSchema[AppExecutionOutSchema],
)
async def get_execution_detail_controller(
    id: Annotated[int, Path(description="执行记录ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:execution:detail"]))],
) -> JSONResponse:
    result = await AppExecutionService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取执行记录详情成功")


@AppExecutionRouter.get(
    "/list",
    summary="执行记录列表",
    response_model=ResponseSchema[list[AppExecutionOutSchema]],
)
async def get_execution_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppExecutionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:execution:query"]))],
) -> JSONResponse:
    result = await AppExecutionService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询执行记录列表成功")
    return SuccessResponse(data=result, msg="查询执行记录列表成功")


@AppExecutionRouter.post(
    "/create",
    summary="创建执行记录",
    response_model=ResponseSchema[AppExecutionOutSchema],
)
async def create_execution_controller(
    data: AppExecutionCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:execution:create"]))],
) -> JSONResponse:
    result = await AppExecutionService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建执行记录成功")


@AppExecutionRouter.put(
    "/update/{id}",
    summary="更新执行记录",
    response_model=ResponseSchema[AppExecutionOutSchema],
)
async def update_execution_controller(
    id: Annotated[int, Path(description="执行记录ID")],
    data: AppExecutionUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:execution:update"]))],
) -> JSONResponse:
    result = await AppExecutionService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新执行记录成功")


@AppExecutionRouter.post(
    "/restore/{id}",
    summary="从回收站恢复执行记录",
    response_model=ResponseSchema[AppExecutionOutSchema],
)
async def restore_execution_controller(
    id: Annotated[int, Path(description="执行记录ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:execution:update"]))],
) -> JSONResponse:
    result = await AppExecutionService.restore_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="恢复执行记录成功")


@AppExecutionRouter.delete(
    "/delete",
    summary="删除执行记录",
    response_model=ResponseSchema[None],
)
async def delete_execution_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:execution:delete"]))],
    permanent: Annotated[bool, Query(description="是否永久删除")] = False,
) -> JSONResponse:
    await AppExecutionService.delete_service(auth=auth, ids=ids, permanent=permanent)
    return SuccessResponse(msg="删除执行记录成功" if permanent else "执行记录已移入回收站")


@AppExecutionRouter.post(
    "/run",
    summary="执行 APP 用例",
    response_model=ResponseSchema[AppExecutionOutSchema],
)
async def run_execution_controller(
    request: Request,
    data: AppExecutionRunSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:execution:run"]))],
) -> JSONResponse:
    result = await AppExecutionService.run_service(
        auth=auth,
        data=data,
        redis=request.app.state.redis,
    )
    return SuccessResponse(data=result, msg="用例执行完成")
