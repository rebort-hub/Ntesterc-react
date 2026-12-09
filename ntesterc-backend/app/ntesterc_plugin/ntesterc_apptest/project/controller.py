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
    AppProjectCreateSchema,
    AppProjectOutSchema,
    AppProjectQueryParam,
    AppProjectUpdateSchema,
)
from .service import AppProjectService

AppProjectRouter = APIRouter(route_class=OperationLogRoute, prefix="/project", tags=["APP自动化项目"])


@AppProjectRouter.get(
    "/detail/{id}",
    summary="APP项目详情",
    response_model=ResponseSchema[AppProjectOutSchema],
)
async def get_project_detail_controller(
    id: Annotated[int, Path(description="APP项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:project:detail"]))],
) -> JSONResponse:
    result = await AppProjectService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取APP项目详情成功")


@AppProjectRouter.get(
    "/list",
    summary="APP项目列表",
    response_model=ResponseSchema[list[AppProjectOutSchema]],
)
async def get_project_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppProjectQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:project:query"]))],
) -> JSONResponse:
    result = await AppProjectService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询APP项目列表成功")
    return SuccessResponse(data=result, msg="查询APP项目列表成功")


@AppProjectRouter.post(
    "/create",
    summary="创建APP项目",
    response_model=ResponseSchema[AppProjectOutSchema],
)
async def create_project_controller(
    data: AppProjectCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:project:create"]))],
) -> JSONResponse:
    result = await AppProjectService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建APP项目成功")


@AppProjectRouter.put(
    "/update/{id}",
    summary="更新APP项目",
    response_model=ResponseSchema[AppProjectOutSchema],
)
async def update_project_controller(
    id: Annotated[int, Path(description="APP项目ID")],
    data: AppProjectUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:project:update"]))],
) -> JSONResponse:
    result = await AppProjectService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新APP项目成功")


@AppProjectRouter.delete(
    "/delete",
    summary="删除APP项目",
    response_model=ResponseSchema[None],
)
async def delete_project_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:project:delete"]))],
) -> JSONResponse:
    await AppProjectService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除APP项目成功")
