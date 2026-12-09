# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import NotificationRecordOutSchema, NotificationRecordQueryParam
from .service import NotificationRecordService

NotificationRecordRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/record",
    tags=["通知记录"],
)


@NotificationRecordRouter.get("/list", summary="发送记录列表", response_model=ResponseSchema[list[NotificationRecordOutSchema]])
async def list_record(
    search: Annotated[NotificationRecordQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:record:query"]))],
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
) -> JSONResponse:
    return SuccessResponse(
        data=await NotificationRecordService.get_list_service(auth, search, limit=limit),
        msg="查询成功",
    )


@NotificationRecordRouter.get("/detail/{id}", summary="记录详情", response_model=ResponseSchema[NotificationRecordOutSchema])
async def detail_record(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:record:detail"]))],
) -> JSONResponse:
    return SuccessResponse(data=await NotificationRecordService.get_detail_service(auth, id), msg="获取成功")


@NotificationRecordRouter.delete("/delete", summary="删除记录", response_model=ResponseSchema[None])
async def delete_record(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_notification:record:delete"]))],
) -> JSONResponse:
    await NotificationRecordService.delete_service(auth, ids)
    return SuccessResponse(msg="删除成功")
