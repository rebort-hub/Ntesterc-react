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
    AppReportCreateSchema,
    AppReportDashboardOutSchema,
    AppReportGenerateSchema,
    AppReportOutSchema,
    AppReportQueryParam,
    AppReportUpdateSchema,
)
from .service import AppReportService

AppReportRouter = APIRouter(route_class=OperationLogRoute, prefix="/report", tags=["APP报告"])


@AppReportRouter.get(
    "/detail/{id}",
    summary="测试报告详情",
    response_model=ResponseSchema[AppReportOutSchema],
)
async def get_report_detail_controller(
    id: Annotated[int, Path(description="测试报告ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:report:detail"]))],
) -> JSONResponse:
    result = await AppReportService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取测试报告详情成功")


@AppReportRouter.get(
    "/list",
    summary="测试报告列表",
    response_model=ResponseSchema[list[AppReportOutSchema]],
)
async def get_report_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppReportQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:report:query"]))],
) -> JSONResponse:
    result = await AppReportService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询测试报告列表成功")
    return SuccessResponse(data=result, msg="查询测试报告列表成功")


@AppReportRouter.post(
    "/create",
    summary="创建测试报告",
    response_model=ResponseSchema[AppReportOutSchema],
)
async def create_report_controller(
    data: AppReportCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:report:create"]))],
) -> JSONResponse:
    result = await AppReportService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建测试报告成功")


@AppReportRouter.put(
    "/update/{id}",
    summary="更新测试报告",
    response_model=ResponseSchema[AppReportOutSchema],
)
async def update_report_controller(
    id: Annotated[int, Path(description="测试报告ID")],
    data: AppReportUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:report:update"]))],
) -> JSONResponse:
    result = await AppReportService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新测试报告成功")


@AppReportRouter.delete(
    "/delete",
    summary="删除测试报告",
    response_model=ResponseSchema[None],
)
async def delete_report_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:report:delete"]))],
) -> JSONResponse:
    await AppReportService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除测试报告成功")


@AppReportRouter.post(
    "/generate",
    summary="从执行记录生成报告",
    response_model=ResponseSchema[AppReportOutSchema],
)
async def generate_report_controller(
    data: AppReportGenerateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:report:generate"]))],
) -> JSONResponse:
    result = await AppReportService.generate_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="测试报告已生成")


@AppReportRouter.get(
    "/dashboard",
    summary="测试报告概览统计",
    response_model=ResponseSchema[AppReportDashboardOutSchema],
)
async def get_report_dashboard_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:report:query"]))],
) -> JSONResponse:
    result = await AppReportService.dashboard_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取测试报告概览成功")
