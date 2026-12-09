# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .service import NotificationCenterService

NotificationCenterRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/center",
    tags=["通知中心"],
)


@NotificationCenterRouter.get("/overview", summary="通知中心概览", response_model=ResponseSchema[dict])
async def center_overview(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:center:access"]))],
) -> JSONResponse:
    return SuccessResponse(data=await NotificationCenterService.overview_service(auth), msg="查询成功")
