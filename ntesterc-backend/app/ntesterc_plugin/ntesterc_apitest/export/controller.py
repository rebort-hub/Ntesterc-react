# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .service import ApiAutoExportService

ApiAutoExportRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/export",
    tags=["项目导出"],
)


@ApiAutoExportRouter.get(
    "/project",
    summary="导出项目接口数据",
    response_model=ResponseSchema[dict],
)
async def export_api_auto_project_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:export:query"]))],
    project_id: Annotated[int, Query(description="项目ID")],
    export_format: Annotated[str, Query(alias="format", description="openapi|markdown|project_json")],
    base_url: Annotated[str, Query(description="OpenAPI 基础地址")] = "https://example.com",
) -> JSONResponse:
    result = await ApiAutoExportService.export_project_service(
        auth=auth,
        project_id=project_id,
        export_format=export_format,
        base_url=base_url,
    )
    return SuccessResponse(data=result, msg="导出成功")
