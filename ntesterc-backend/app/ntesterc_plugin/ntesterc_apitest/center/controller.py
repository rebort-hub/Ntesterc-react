# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .service import ApiAutoCenterService

ApiAutoCenterRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/center",
    tags=["接口中心"],
)


@ApiAutoCenterRouter.get(
    "/summary",
    summary="接口中心摘要",
    response_model=ResponseSchema[dict],
)
async def get_api_auto_center_summary_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:center:query"]))],
) -> JSONResponse:
    result = await ApiAutoCenterService.get_summary_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取接口中心摘要成功")
