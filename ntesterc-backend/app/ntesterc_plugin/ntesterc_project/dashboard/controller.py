# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import get_current_user
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import ProjectDashboardOverviewSchema
from .service import ProjectDashboardService

ProjectDashboardRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/dashboard",
    tags=["项目工作台"],
)


@ProjectDashboardRouter.get(
    "/overview",
    summary="项目工作台概览",
    description="聚合统计用例、缺陷、计划与项目概况，供控制台测试数据看板使用",
    response_model=ResponseSchema[ProjectDashboardOverviewSchema],
)
async def get_project_dashboard_overview_controller(
    auth: Annotated[AuthSchema, Depends(get_current_user)],
    trend_days: Annotated[int, Query(ge=1, le=90, description="通过率趋势天数")] = 7,
) -> JSONResponse:
    result = await ProjectDashboardService.get_overview_service(auth=auth, trend_days=trend_days)
    return SuccessResponse(data=result, msg="获取项目工作台概览成功")
