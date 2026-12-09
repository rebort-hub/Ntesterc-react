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
    UiProjectCreateSchema,
    UiProjectOutSchema,
    UiProjectQueryParam,
    UiProjectUpdateSchema,
)
from .service import UiProjectService

UiProjectRouter = APIRouter(route_class=OperationLogRoute, prefix="/project", tags=["UI自动化项目"])


@UiProjectRouter.get(
    "/detail/{id}",
    summary="UI项目详情",
    response_model=ResponseSchema[UiProjectOutSchema],
)
async def get_project_detail_controller(
    id: Annotated[int, Path(description="UI项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:project:detail"]))],
) -> JSONResponse:
    result = await UiProjectService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取UI项目详情成功")


@UiProjectRouter.get(
    "/list",
    summary="UI项目列表",
    response_model=ResponseSchema[list[UiProjectOutSchema]],
)
async def get_project_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[UiProjectQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:project:query"]))],
) -> JSONResponse:
    result = await UiProjectService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询UI项目列表成功")
    return SuccessResponse(data=result, msg="查询UI项目列表成功")


@UiProjectRouter.post(
    "/create",
    summary="创建UI项目",
    response_model=ResponseSchema[UiProjectOutSchema],
)
async def create_project_controller(
    data: UiProjectCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:project:create"]))],
) -> JSONResponse:
    result = await UiProjectService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建UI项目成功")


@UiProjectRouter.put(
    "/update/{id}",
    summary="更新UI项目",
    response_model=ResponseSchema[UiProjectOutSchema],
)
async def update_project_controller(
    id: Annotated[int, Path(description="UI项目ID")],
    data: UiProjectUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:project:update"]))],
) -> JSONResponse:
    result = await UiProjectService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新UI项目成功")


@UiProjectRouter.delete(
    "/delete",
    summary="删除UI项目",
    response_model=ResponseSchema[None],
)
async def delete_project_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:project:delete"]))],
) -> JSONResponse:
    await UiProjectService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除UI项目成功")
