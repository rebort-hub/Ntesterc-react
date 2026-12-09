# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Header, Path, Query
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission, db_getter
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoCaptureEntryBatchPushSchema,
    ApiAutoCaptureImportSchema,
    ApiAutoCaptureSessionCreateSchema,
    ApiAutoCaptureSessionQueryParam,
)
from .service import ApiAutoCaptureIngestService

ApiAutoCaptureIngestRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/capture",
    tags=["流量录制"],
)


@ApiAutoCaptureIngestRouter.post(
    "/session/create",
    summary="创建 Chrome 插件录制会话",
    response_model=ResponseSchema[dict],
)
async def create_api_auto_capture_session_controller(
    data: ApiAutoCaptureSessionCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:capture:create"]))],
) -> JSONResponse:
    result = await ApiAutoCaptureIngestService.create_session_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建录制会话成功")


@ApiAutoCaptureIngestRouter.get(
    "/session/list",
    summary="录制会话列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_api_auto_capture_session_controller(
    search: Annotated[ApiAutoCaptureSessionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:capture:query"]))],
) -> JSONResponse:
    result = await ApiAutoCaptureIngestService.list_sessions_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询录制会话成功")


@ApiAutoCaptureIngestRouter.get(
    "/session/{session_key}/entries",
    summary="录制条目列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_api_auto_capture_entry_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:capture:query"]))],
) -> JSONResponse:
    result = await ApiAutoCaptureIngestService.list_entries_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="查询录制条目成功")


@ApiAutoCaptureIngestRouter.post(
    "/session/{session_key}/close",
    summary="关闭录制会话",
    response_model=ResponseSchema[dict],
)
async def close_api_auto_capture_session_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:capture:update"]))],
) -> JSONResponse:
    result = await ApiAutoCaptureIngestService.close_session_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="关闭录制会话成功")


@ApiAutoCaptureIngestRouter.post(
    "/session/{session_key}/import",
    summary="将录制流量导入为接口",
    response_model=ResponseSchema[dict],
)
async def import_api_auto_capture_entry_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: ApiAutoCaptureImportSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:capture:import"]))],
) -> JSONResponse:
    result = await ApiAutoCaptureIngestService.import_entries_service(
        auth=auth, session_key=session_key, data=data
    )
    return SuccessResponse(data=result, msg="导入录制流量成功")


ApiAutoCapturePushRouter = APIRouter(
    prefix="/capture",
    tags=["流量录制插件推送"],
)


@ApiAutoCapturePushRouter.post(
    "/push/{session_key}",
    summary="Chrome 插件推送录制流量（公开）",
    response_model=ResponseSchema[dict],
)
async def push_api_auto_capture_entry_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: ApiAutoCaptureEntryBatchPushSchema,
    db: Annotated[AsyncSession, Depends(db_getter)],
    x_capture_token: Annotated[str | None, Header(alias="X-Capture-Token")] = None,
) -> JSONResponse:
    result = await ApiAutoCaptureIngestService.push_entries_public_service(
        db, session_key=session_key, data=data, capture_token=x_capture_token
    )
    return SuccessResponse(data=result, msg="推送成功")
