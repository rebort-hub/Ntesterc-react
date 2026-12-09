# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, File, Header, UploadFile
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import db_getter

from .schema import UiAgentHeartbeatSchema, UiAgentPollOutSchema, UiAgentReportSchema
from .service import UiAgentRuntimeService

UiAgentRuntimeRouter = APIRouter(
    prefix="/agent/runtime",
    tags=["UI测试Agent运行时"],
)


@UiAgentRuntimeRouter.post(
    "/heartbeat",
    summary="Agent 心跳（Token 认证）",
    response_model=ResponseSchema[dict],
)
async def ui_agent_heartbeat_controller(
    data: UiAgentHeartbeatSchema,
    db: Annotated[AsyncSession, Depends(db_getter)],
    x_agent_token: Annotated[str | None, Header(alias="X-Agent-Token")] = None,
) -> JSONResponse:
    result = await UiAgentRuntimeService.heartbeat_service(db, x_agent_token, data)
    return SuccessResponse(data=result, msg="心跳成功")


@UiAgentRuntimeRouter.get(
    "/poll",
    summary="Agent 拉取待执行任务",
    response_model=ResponseSchema[UiAgentPollOutSchema],
)
async def ui_agent_poll_controller(
    db: Annotated[AsyncSession, Depends(db_getter)],
    x_agent_token: Annotated[str | None, Header(alias="X-Agent-Token")] = None,
) -> JSONResponse:
    result = await UiAgentRuntimeService.poll_job_service(db, x_agent_token)
    return SuccessResponse(data=result, msg="拉取成功")


@UiAgentRuntimeRouter.post(
    "/report",
    summary="Agent 回传任务结果",
    response_model=ResponseSchema[dict],
)
async def ui_agent_report_controller(
    data: UiAgentReportSchema,
    db: Annotated[AsyncSession, Depends(db_getter)],
    x_agent_token: Annotated[str | None, Header(alias="X-Agent-Token")] = None,
) -> JSONResponse:
    result = await UiAgentRuntimeService.report_job_service(db, x_agent_token, data)
    return SuccessResponse(data=result, msg="结果已回传")


@UiAgentRuntimeRouter.post(
    "/screenshot",
    summary="Agent 上报实时画面截图",
    response_model=ResponseSchema[dict],
)
async def ui_agent_screenshot_controller(
    db: Annotated[AsyncSession, Depends(db_getter)],
    file: UploadFile = File(...),
    x_agent_token: Annotated[str | None, Header(alias="X-Agent-Token")] = None,
) -> JSONResponse:
    content = await file.read()
    ext = (file.filename or "jpeg").rsplit(".", 1)[-1]
    result = await UiAgentRuntimeService.save_screenshot_service(db, x_agent_token, content, ext)
    return SuccessResponse(data=result, msg="截图已保存")
