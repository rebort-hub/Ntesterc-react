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
    AppCaseCreateSchema,
    AppCaseFlowUpdateSchema,
    AppCaseOutSchema,
    AppCaseQueryParam,
    AppCaseUpdateSchema,
)
from .service import AppCaseService

AppCaseRouter = APIRouter(route_class=OperationLogRoute, prefix="/case", tags=["APP用例"])


@AppCaseRouter.get(
    "/detail/{id}",
    summary="APP用例详情",
    response_model=ResponseSchema[AppCaseOutSchema],
)
async def get_case_detail_controller(
    id: Annotated[int, Path(description="APP用例ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:case:detail"]))],
) -> JSONResponse:
    result = await AppCaseService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取APP用例详情成功")


@AppCaseRouter.get(
    "/list",
    summary="APP用例列表",
    response_model=ResponseSchema[list[AppCaseOutSchema]],
)
async def get_case_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppCaseQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:case:query"]))],
) -> JSONResponse:
    result = await AppCaseService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询APP用例列表成功")
    return SuccessResponse(data=result, msg="查询APP用例列表成功")


@AppCaseRouter.post(
    "/create",
    summary="创建APP用例",
    response_model=ResponseSchema[AppCaseOutSchema],
)
async def create_case_controller(
    data: AppCaseCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:case:create"]))],
) -> JSONResponse:
    result = await AppCaseService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建APP用例成功")


@AppCaseRouter.put(
    "/update/{id}",
    summary="更新APP用例",
    response_model=ResponseSchema[AppCaseOutSchema],
)
async def update_case_controller(
    id: Annotated[int, Path(description="APP用例ID")],
    data: AppCaseUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:case:update"]))],
) -> JSONResponse:
    result = await AppCaseService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新APP用例成功")


@AppCaseRouter.put(
    "/flow/{id}",
    summary="更新APP用例编排",
    response_model=ResponseSchema[AppCaseOutSchema],
)
async def update_case_flow_controller(
    id: Annotated[int, Path(description="APP用例ID")],
    data: AppCaseFlowUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:case:update"]))],
) -> JSONResponse:
    result = await AppCaseService.update_flow_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新编排成功")


@AppCaseRouter.delete(
    "/delete",
    summary="删除APP用例",
    response_model=ResponseSchema[None],
)
async def delete_case_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:case:delete"]))],
) -> JSONResponse:
    await AppCaseService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除APP用例成功")
