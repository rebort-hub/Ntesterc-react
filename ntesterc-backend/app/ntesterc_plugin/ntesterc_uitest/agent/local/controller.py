# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, File, Path, Query, UploadFile
from starlette.requests import Request
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission, db_getter

from .auth import LocalAgentContext, get_local_agent_context
from .schema import (
    AgentHeartbeatBody,
    AgentJobCompleteBody,
    AgentJobReportLogBody,
    AgentJobReportStepBody,
    AgentPairTokenBody,
    AgentRegisterBody,
)
from .service import UiLocalAgentService

UiAgentLocalUserRouter = APIRouter(prefix="/agent", tags=["UI本地Agent-用户"])

UiAgentLocalRouter = APIRouter(prefix="/agent", tags=["UI本地Agent-Python"])


@UiAgentLocalUserRouter.post(
    "/pair-token",
    summary="生成本地 Python Agent 配对码",
    response_model=ResponseSchema[dict],
)
async def ui_agent_pair_token_controller(
    request: Request,
    body: AgentPairTokenBody,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:agent:create"]))],
) -> JSONResponse:
    redis = request.app.state.redis
    result = await UiLocalAgentService.create_pairing_token_service(
        redis,
        project_id=body.project_id,
        ttl_seconds=body.ttl_seconds,
        creator_id=auth.user.id if auth.user else None,
    )
    return SuccessResponse(data=result, msg="配对码已生成")


@UiAgentLocalUserRouter.post(
    "/sweep-stale",
    summary="清理离线 Python Agent 实例",
    response_model=ResponseSchema[dict],
)
async def ui_agent_sweep_stale_controller(
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:agent:update"]))],
) -> JSONResponse:
    count = await UiLocalAgentService.sweep_stale_agents_service(db)
    return SuccessResponse(data={"offlineCount": count}, msg="清理完成")


@UiAgentLocalRouter.post(
    "/register",
    summary="本地 Python Agent 注册",
    response_model=ResponseSchema[dict],
)
async def ui_agent_register_controller(
    request: Request,
    body: AgentRegisterBody,
    db: Annotated[AsyncSession, Depends(db_getter)],
) -> JSONResponse:
    redis = request.app.state.redis
    result = await UiLocalAgentService.register_agent_service(db, redis, body)
    return SuccessResponse(data=result, msg="注册成功")


@UiAgentLocalRouter.post(
    "/heartbeat",
    summary="本地 Python Agent 心跳",
    response_model=ResponseSchema[dict],
)
async def ui_agent_local_heartbeat_controller(
    request: Request,
    body: AgentHeartbeatBody,
    db: Annotated[AsyncSession, Depends(db_getter)],
    ctx: Annotated[LocalAgentContext, Depends(get_local_agent_context)],
) -> JSONResponse:
    redis = getattr(request.app.state, "redis", None)
    result = await UiLocalAgentService.heartbeat_service(db, ctx, body, redis=redis)
    await UiLocalAgentService.sweep_stale_agents_service(db)
    return SuccessResponse(data=result, msg="心跳成功")


@UiAgentLocalRouter.post(
    "/screenshot",
    summary="本地 Python Agent 上报截图",
    response_model=ResponseSchema[dict],
)
async def ui_agent_local_screenshot_controller(
    db: Annotated[AsyncSession, Depends(db_getter)],
    ctx: Annotated[LocalAgentContext, Depends(get_local_agent_context)],
    file: UploadFile = File(...),
) -> JSONResponse:
    content = await file.read()
    ext = (file.filename or "jpeg").rsplit(".", 1)[-1]
    result = await UiLocalAgentService.save_screenshot_service(db, ctx, content, ext)
    return SuccessResponse(data=result, msg="截图已保存")


@UiAgentLocalRouter.get(
    "/jobs/poll",
    summary="本地 Python Agent 拉取任务",
    response_model=ResponseSchema[list[dict]],
)
async def ui_agent_poll_jobs_controller(
    db: Annotated[AsyncSession, Depends(db_getter)],
    ctx: Annotated[LocalAgentContext, Depends(get_local_agent_context)],
) -> JSONResponse:
    jobs = await UiLocalAgentService.poll_jobs_service(db, ctx)
    return SuccessResponse(data=jobs, msg="拉取成功")


@UiAgentLocalRouter.post(
    "/jobs/{execution_id}/log",
    summary="上报执行日志",
    response_model=ResponseSchema[None],
)
async def ui_agent_job_log_controller(
    body: AgentJobReportLogBody,
    execution_id: Annotated[int, Path(description="任务ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    ctx: Annotated[LocalAgentContext, Depends(get_local_agent_context)],
) -> JSONResponse:
    await UiLocalAgentService.report_log_service(db, ctx, execution_id, body)
    return SuccessResponse(msg="已记录")


@UiAgentLocalRouter.post(
    "/jobs/{execution_id}/step",
    summary="上报步骤结果",
    response_model=ResponseSchema[None],
)
async def ui_agent_job_step_controller(
    body: AgentJobReportStepBody,
    execution_id: Annotated[int, Path(description="任务ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    ctx: Annotated[LocalAgentContext, Depends(get_local_agent_context)],
) -> JSONResponse:
    await UiLocalAgentService.report_step_service(db, ctx, execution_id, body)
    return SuccessResponse(msg="已记录")


@UiAgentLocalRouter.post(
    "/jobs/{execution_id}/complete",
    summary="完成任务",
    response_model=ResponseSchema[None],
)
async def ui_agent_job_complete_controller(
    body: AgentJobCompleteBody,
    execution_id: Annotated[int, Path(description="任务ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    ctx: Annotated[LocalAgentContext, Depends(get_local_agent_context)],
) -> JSONResponse:
    await UiLocalAgentService.complete_job_service(db, ctx, execution_id, body)
    return SuccessResponse(msg="任务已完成")


@UiAgentLocalRouter.post(
    "/jobs/{execution_id}/artifact",
    summary="上传步骤截图/录屏",
    response_model=ResponseSchema[dict],
)
async def ui_agent_job_artifact_controller(
    execution_id: Annotated[int, Path(description="任务ID")],
    ctx: Annotated[LocalAgentContext, Depends(get_local_agent_context)],
    browser: int = Query(1),
    file: UploadFile = File(...),
) -> JSONResponse:
    content = await file.read()
    result = await UiLocalAgentService.upload_artifact_service(
        ctx,
        execution_id,
        browser,
        file.filename or "artifact.png",
        content,
    )
    return SuccessResponse(data=result, msg="上传成功")
