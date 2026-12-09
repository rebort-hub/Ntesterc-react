# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path, Query
from fastapi.responses import HTMLResponse, JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import ApiAutoRunReportCompareSchema, ApiAutoRunReportOutSchema, ApiAutoRunReportQueryParam
from .service import ApiAutoRunReportService

ApiAutoRunReportRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/report",
    tags=["执行报告"],
)


@ApiAutoRunReportRouter.get("/list", summary="报告列表", response_model=ResponseSchema[list[ApiAutoRunReportOutSchema]])
async def list_run_report(
    search: Annotated[ApiAutoRunReportQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:report:query"]))],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoRunReportService.get_list_service(auth, search, limit=limit),
        msg="查询成功",
    )


@ApiAutoRunReportRouter.get("/detail/{id}", summary="报告详情", response_model=ResponseSchema[ApiAutoRunReportOutSchema])
async def detail_run_report(
    id: Annotated[int, Path(description="报告ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:report:detail"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunReportService.get_detail_service(auth, id), msg="获取成功")


@ApiAutoRunReportRouter.get("/html/{id}", summary="报告 HTML 预览")
async def html_run_report(
    id: Annotated[int, Path(description="报告ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:report:detail"]))],
) -> HTMLResponse:
    data = await ApiAutoRunReportService.get_html_service(auth, id)
    return HTMLResponse(content=data.get("html") or "<p>无内容</p>")


@ApiAutoRunReportRouter.post("/compare", summary="对比两次批量执行", response_model=ResponseSchema[dict])
async def compare_run_report(
    data: ApiAutoRunReportCompareSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:report:query"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoRunReportService.compare_batch_executions_service(auth, data),
        msg="对比完成",
    )


@ApiAutoRunReportRouter.delete("/delete", summary="删除报告", response_model=ResponseSchema[None])
async def delete_run_report(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:report:delete"]))],
) -> JSONResponse:
    await ApiAutoRunReportService.delete_service(auth, ids)
    return SuccessResponse(msg="删除成功")
