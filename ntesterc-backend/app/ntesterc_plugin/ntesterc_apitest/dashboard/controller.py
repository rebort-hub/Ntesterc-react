# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .service import ApiAutoDashboardService

ApiAutoDashboardRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/dashboard",
    tags=["接口看板"],
)


@ApiAutoDashboardRouter.get(
    "/overview",
    summary="接口看板概览",
    response_model=ResponseSchema[dict],
)
async def get_api_auto_dashboard_overview_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:dashboard:query"]))],
) -> JSONResponse:
    result = await ApiAutoDashboardService.get_overview_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取接口看板概览成功")
