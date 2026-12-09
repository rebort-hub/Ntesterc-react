# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Header, Path, Request
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission, db_getter
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    AppRecorderCaptureSchema,
    AppRecorderDebugExecuteSchema,
    AppRecorderImportSchema,
    AppRecorderReorderStepsSchema,
    AppRecorderSessionCreateSchema,
    AppRecorderSessionOutSchema,
    AppRecorderSessionPatchSchema,
    AppRecorderSessionQueryParam,
    AppRecorderStepBatchPushSchema,
    AppRecorderStepUpdateSchema,
)
from .service import AppRecorderService

AppRecorderRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/recorder",
    tags=["APP步骤录制"],
)


@AppRecorderRouter.post(
    "/session/create",
    summary="创建 APP 录制会话",
    response_model=ResponseSchema[dict],
)
async def create_app_recorder_session_controller(
    data: AppRecorderSessionCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:create"]))],
) -> JSONResponse:
    result = await AppRecorderService.create_session_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建录制会话成功")


@AppRecorderRouter.get(
    "/session/list",
    summary="录制会话列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_app_recorder_session_controller(
    search: Annotated[AppRecorderSessionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:query"]))],
) -> JSONResponse:
    result = await AppRecorderService.list_sessions_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询录制会话成功")


@AppRecorderRouter.get(
    "/session/{session_key}/steps",
    summary="录制步骤列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_app_recorder_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:query"]))],
) -> JSONResponse:
    result = await AppRecorderService.list_steps_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="查询录制步骤成功")


@AppRecorderRouter.post(
    "/session/{session_key}/steps/push",
    summary="手动追加录制步骤",
    response_model=ResponseSchema[dict],
)
async def push_app_recorder_steps_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: AppRecorderStepBatchPushSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.push_steps_service(auth=auth, session_key=session_key, data=data)
    return SuccessResponse(data=result, msg="追加步骤成功")


@AppRecorderRouter.patch(
    "/session/{session_key}/steps/{step_id}",
    summary="更新录制步骤",
    response_model=ResponseSchema[dict],
)
async def update_app_recorder_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    step_id: Annotated[int, Path(description="步骤ID")],
    data: AppRecorderStepUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.update_step_service(
        auth=auth, session_key=session_key, step_id=step_id, data=data
    )
    return SuccessResponse(data=result, msg="更新步骤成功")


@AppRecorderRouter.delete(
    "/session/{session_key}/steps/{step_id}",
    summary="删除录制步骤",
    response_model=ResponseSchema[dict],
)
async def delete_app_recorder_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    step_id: Annotated[int, Path(description="步骤ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.delete_step_service(
        auth=auth, session_key=session_key, step_id=step_id
    )
    return SuccessResponse(data=result, msg="删除步骤成功")


@AppRecorderRouter.delete(
    "/session/{session_key}/steps",
    summary="清空录制步骤",
    response_model=ResponseSchema[dict],
)
async def clear_app_recorder_steps_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.clear_steps_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="已清空录制步骤")


@AppRecorderRouter.patch(
    "/session/{session_key}",
    summary="更新录制会话元数据",
    response_model=ResponseSchema[dict],
)
async def patch_app_recorder_session_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: AppRecorderSessionPatchSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.patch_session_service(auth=auth, session_key=session_key, data=data)
    return SuccessResponse(data=result, msg="会话已更新")


@AppRecorderRouter.put(
    "/session/{session_key}/steps/reorder",
    summary="重排录制步骤顺序",
    response_model=ResponseSchema[dict],
)
async def reorder_app_recorder_steps_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: AppRecorderReorderStepsSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.reorder_steps_service(auth=auth, session_key=session_key, data=data)
    return SuccessResponse(data=result, msg="步骤顺序已更新")


@AppRecorderRouter.post(
    "/session/{session_key}/debug/execute",
    summary="单步调试执行录制步骤",
    response_model=ResponseSchema[dict],
)
async def debug_execute_app_recorder_step_controller(
    request: Request,
    session_key: Annotated[str, Path(description="会话Key")],
    data: AppRecorderDebugExecuteSchema,
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.debug_execute_step_service(
        auth=auth,
        session_key=session_key,
        data=data,
        db=db,
        redis=request.app.state.redis,
    )
    return SuccessResponse(data=result, msg="步骤执行完成")


@AppRecorderRouter.get(
    "/device/{device_id}/elements",
    summary="抓取设备当前控件树（扁平列表）",
    response_model=ResponseSchema[dict],
)
async def list_app_device_elements_controller(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:query"]))],
    limit: int = 200,
) -> JSONResponse:
    result = await AppRecorderService.list_device_elements_service(
        auth=auth,
        device_id=device_id,
        limit=limit,
        db=db,
        redis=request.app.state.redis,
    )
    return SuccessResponse(data=result, msg="抓取控件成功")


@AppRecorderRouter.get(
    "/device/{device_id}/pick",
    summary="按坐标拾取控件",
    response_model=ResponseSchema[dict],
)
async def pick_app_device_element_controller(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:query"]))],
    x: int = 0,
    y: int = 0,
) -> JSONResponse:
    result = await AppRecorderService.pick_element_at_point_service(
        auth=auth,
        device_id=device_id,
        x=x,
        y=y,
        db=db,
        redis=request.app.state.redis,
    )
    return SuccessResponse(data=result, msg="拾取完成")


@AppRecorderRouter.post(
    "/session/{session_key}/record/start",
    summary="开始录制",
    response_model=ResponseSchema[dict],
)
async def start_app_recording_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.start_recording_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="已开始录制")


@AppRecorderRouter.post(
    "/session/{session_key}/record/stop",
    summary="停止录制",
    response_model=ResponseSchema[dict],
)
async def stop_app_recording_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.stop_recording_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="已停止录制")


@AppRecorderRouter.post(
    "/session/{session_key}/capture",
    summary="采集云真机操控事件为录制步骤",
    response_model=ResponseSchema[dict],
)
async def capture_app_recorder_event_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: AppRecorderCaptureSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.capture_event_service(auth=auth, session_key=session_key, data=data)
    return SuccessResponse(data=result, msg="事件采集完成")


@AppRecorderRouter.post(
    "/session/{session_key}/close",
    summary="关闭录制会话",
    response_model=ResponseSchema[dict],
)
async def close_app_recorder_session_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:update"]))],
) -> JSONResponse:
    result = await AppRecorderService.close_session_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="关闭录制会话成功")


@AppRecorderRouter.delete(
    "/session/{session_key}",
    summary="删除录制会话",
    response_model=ResponseSchema[bool],
)
async def delete_app_recorder_session_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:delete"]))],
) -> JSONResponse:
    result = await AppRecorderService.delete_session_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="删除录制会话成功")


@AppRecorderRouter.post(
    "/session/{session_key}/export-flow",
    summary="导出录制步骤为编排草稿",
    response_model=ResponseSchema[dict],
)
async def export_app_recorder_flow_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:query"]))],
) -> JSONResponse:
    result = await AppRecorderService.export_flow_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="导出编排草稿成功")


@AppRecorderRouter.post(
    "/session/{session_key}/import",
    summary="将录制步骤导入为 APP 用例",
    response_model=ResponseSchema[dict],
)
async def import_app_recorder_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: AppRecorderImportSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:recorder:import"]))],
) -> JSONResponse:
    result = await AppRecorderService.import_steps_service(auth=auth, session_key=session_key, data=data)
    return SuccessResponse(data=result, msg="导入录制步骤成功")


AppRecorderPushRouter = APIRouter(
    prefix="/recorder",
    tags=["APP步骤录制推送"],
)


@AppRecorderPushRouter.post(
    "/push/{session_key}",
    summary="设备/Agent 推送录制步骤（公开）",
    response_model=ResponseSchema[dict],
)
async def push_app_recorder_step_public_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: AppRecorderStepBatchPushSchema,
    db: Annotated[AsyncSession, Depends(db_getter)],
    x_recorder_token: Annotated[str | None, Header(alias="X-Recorder-Token")] = None,
) -> JSONResponse:
    result = await AppRecorderService.push_steps_public_service(
        db, session_key=session_key, data=data, recorder_token=x_recorder_token
    )
    return SuccessResponse(data=result, msg="推送成功")
