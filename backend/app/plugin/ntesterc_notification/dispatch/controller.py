# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_system.auth.schema import AuthSchema
from app.common.response import ResponseSchema, SuccessResponse
from app.core.dependencies import AuthPermission
from app.core.router_class import OperationLogRoute

from .schema import NotificationSendSchema
from .service import NotificationDispatchService

NotificationDispatchRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/dispatch",
    tags=["通知发送"],
)


@NotificationDispatchRouter.post("/send", summary="发送通知", response_model=ResponseSchema[dict])
async def send_notification(
    data: NotificationSendSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:dispatch:send"]))],
) -> JSONResponse:
    result = await NotificationDispatchService.send_service(auth, data)
    msg = "发送成功" if result.get("ok") else "发送失败"
    return SuccessResponse(data=result, msg=msg)
