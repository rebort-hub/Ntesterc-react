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
    UiReportCreateSchema,
    UiReportOutSchema,
    UiReportQueryParam,
    UiReportSummaryQueryParam,
    UiReportUpdateSchema,
)
from .service import UiReportService

UiReportRouter = APIRouter(route_class=OperationLogRoute, prefix="/report", tags=["UI测试报告"])


@UiReportRouter.get(
    "/detail/{id}",
    summary="测试报告详情",
    response_model=ResponseSchema[UiReportOutSchema],
)
async def get_report_detail_controller(
    id: Annotated[int, Path(description="测试报告ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:report:detail"]))],
) -> JSONResponse:
    result = await UiReportService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取测试报告详情成功")


@UiReportRouter.get(
    "/list",
    summary="测试报告列表",
    response_model=ResponseSchema[list[UiReportOutSchema]],
)
async def get_report_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[UiReportQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:report:query"]))],
) -> JSONResponse:
    result = await UiReportService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询测试报告列表成功")
    return SuccessResponse(data=result, msg="查询测试报告列表成功")


@UiReportRouter.get(
    "/summary",
    summary="测试报告统计与趋势",
    response_model=ResponseSchema[dict],
)
async def get_report_summary_controller(
    search: Annotated[UiReportSummaryQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:report:query"]))],
) -> JSONResponse:
    result = await UiReportService.get_summary_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="获取报告统计成功")


@UiReportRouter.post(
    "/create",
    summary="创建测试报告",
    response_model=ResponseSchema[UiReportOutSchema],
)
async def create_report_controller(
    data: UiReportCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:report:create"]))],
) -> JSONResponse:
    result = await UiReportService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建测试报告成功")


@UiReportRouter.put(
    "/update/{id}",
    summary="更新测试报告",
    response_model=ResponseSchema[UiReportOutSchema],
)
async def update_report_controller(
    id: Annotated[int, Path(description="测试报告ID")],
    data: UiReportUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:report:update"]))],
) -> JSONResponse:
    result = await UiReportService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新测试报告成功")


@UiReportRouter.delete(
    "/delete",
    summary="删除测试报告",
    response_model=ResponseSchema[None],
)
async def delete_report_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:report:delete"]))],
) -> JSONResponse:
    await UiReportService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除测试报告成功")
