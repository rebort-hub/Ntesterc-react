# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    AppCaseSuiteCreateSchema,
    AppCaseSuiteOutSchema,
    AppCaseSuiteQueryParam,
    AppCaseSuiteTreeNodeSchema,
    AppCaseSuiteUpdateSchema,
)
from .service import AppCaseSuiteService

AppSuiteRouter = APIRouter(route_class=OperationLogRoute, prefix="/suite", tags=["APP用例集"])


@AppSuiteRouter.get(
    "/detail/{id}",
    summary="用例集详情",
    response_model=ResponseSchema[AppCaseSuiteOutSchema],
)
async def get_suite_detail_controller(
    id: Annotated[int, Path(description="用例集ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:suite:detail"]))],
) -> JSONResponse:
    result = await AppCaseSuiteService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取用例集详情成功")


@AppSuiteRouter.get(
    "/list",
    summary="用例集列表",
    response_model=ResponseSchema[list[AppCaseSuiteOutSchema]],
)
async def get_suite_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppCaseSuiteQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:suite:query"]))],
) -> JSONResponse:
    result = await AppCaseSuiteService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询APP用例集列表成功")
    return SuccessResponse(data=result, msg="查询用例集列表成功")


@AppSuiteRouter.get(
    "/tree",
    summary="用例集树",
    response_model=ResponseSchema[list[AppCaseSuiteTreeNodeSchema]],
)
async def get_suite_tree_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:suite:query"]))],
) -> JSONResponse:
    result = await AppCaseSuiteService.get_tree_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="查询用例集树成功")


@AppSuiteRouter.post(
    "/create",
    summary="创建用例集",
    response_model=ResponseSchema[AppCaseSuiteOutSchema],
)
async def create_suite_controller(
    data: AppCaseSuiteCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:suite:create"]))],
) -> JSONResponse:
    result = await AppCaseSuiteService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建用例集成功")


@AppSuiteRouter.put(
    "/update/{id}",
    summary="更新用例集",
    response_model=ResponseSchema[AppCaseSuiteOutSchema],
)
async def update_suite_controller(
    id: Annotated[int, Path(description="用例集ID")],
    data: AppCaseSuiteUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:suite:update"]))],
) -> JSONResponse:
    result = await AppCaseSuiteService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新用例集成功")


@AppSuiteRouter.delete(
    "/delete",
    summary="删除用例集",
    response_model=ResponseSchema[None],
)
async def delete_suite_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:suite:delete"]))],
) -> JSONResponse:
    await AppCaseSuiteService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除用例集成功")
