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
    UiCaseCreateSchema,
    UiCaseFlowUpdateSchema,
    UiCaseOutSchema,
    UiCaseQueryParam,
    UiCaseUpdateSchema,
)
from .service import UiCaseService

UiCaseRouter = APIRouter(route_class=OperationLogRoute, prefix="/case", tags=["UI用例"])


@UiCaseRouter.get(
    "/detail/{id}",
    summary="UI用例详情",
    response_model=ResponseSchema[UiCaseOutSchema],
)
async def get_case_detail_controller(
    id: Annotated[int, Path(description="UI用例ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:detail"]))],
) -> JSONResponse:
    result = await UiCaseService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取UI用例详情成功")


@UiCaseRouter.get(
    "/list",
    summary="UI用例列表",
    response_model=ResponseSchema[list[UiCaseOutSchema]],
)
async def get_case_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[UiCaseQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:query"]))],
) -> JSONResponse:
    result = await UiCaseService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询UI用例列表成功")
    return SuccessResponse(data=result, msg="查询UI用例列表成功")


@UiCaseRouter.post(
    "/create",
    summary="创建UI用例",
    response_model=ResponseSchema[UiCaseOutSchema],
)
async def create_case_controller(
    data: UiCaseCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:create"]))],
) -> JSONResponse:
    result = await UiCaseService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建UI用例成功")


@UiCaseRouter.put(
    "/update/{id}",
    summary="更新UI用例",
    response_model=ResponseSchema[UiCaseOutSchema],
)
async def update_case_controller(
    id: Annotated[int, Path(description="UI用例ID")],
    data: UiCaseUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:update"]))],
) -> JSONResponse:
    result = await UiCaseService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新UI用例成功")


@UiCaseRouter.put(
    "/flow/{id}",
    summary="更新用例编排",
    response_model=ResponseSchema[UiCaseOutSchema],
)
async def update_case_flow_controller(
    id: Annotated[int, Path(description="UI用例ID")],
    data: UiCaseFlowUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:update"]))],
) -> JSONResponse:
    result = await UiCaseService.update_flow_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新用例编排成功")


@UiCaseRouter.post(
    "/restore/{id}",
    summary="从回收站恢复用例",
    response_model=ResponseSchema[UiCaseOutSchema],
)
async def restore_case_controller(
    id: Annotated[int, Path(description="UI用例ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:update"]))],
) -> JSONResponse:
    result = await UiCaseService.restore_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="恢复用例成功")


@UiCaseRouter.delete(
    "/delete",
    summary="删除UI用例",
    response_model=ResponseSchema[None],
)
async def delete_case_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:case:delete"]))],
    ids: Annotated[list[int], Body(description="ID列表")],
    permanent: Annotated[bool, Query(description="是否永久删除")] = False,
) -> JSONResponse:
    await UiCaseService.delete_service(auth=auth, ids=ids, permanent=permanent)
    return SuccessResponse(msg="删除UI用例成功" if permanent else "用例已移入回收站")
