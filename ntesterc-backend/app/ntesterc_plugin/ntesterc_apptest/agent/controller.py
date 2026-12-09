# -*- coding: utf-8 -*-
# @author: ntesterc
"""APP 设备推流 / 云真机 HTTP 路由（discover: /apptest/agent|device）。"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, File, Path, Query, Request, UploadFile
from fastapi.responses import FileResponse, JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission, db_getter
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .auth import AppAgentContext, get_app_agent_context
from .control_ops import acquire_session, broadcast_group_control, get_session, release_session, send_control
from .device_cloud_ops import (
    exec_adb,
    exec_shell,
    fetch_logcat_lines,
    install_app,
    launch_app,
    load_install_payload_meta,
    request_app_list,
    request_screenshot,
    sample_performance,
    start_logcat,
    stop_logcat,
)
from .schema import (
    AdbExecBody,
    AgentHeartbeatBody,
    AgentPairTokenBody,
    AgentRegisterBody,
    DeviceControlBody,
    GroupControlBody,
    LaunchAppBody,
    PerfSampleBody,
    SessionAcquireBody,
    ShellExecBody,
)
from .service import AppAgentService

AppAgentUserRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/agent",
    tags=["APP设备推流节点-用户"],
)

AppAgentMachineRouter = APIRouter(
    prefix="/agent",
    tags=["APP设备推流节点-Machine"],
)

AppDeviceControlRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/device",
    tags=["APP云真机操作"],
)


@AppAgentUserRouter.post(
    "/pair-token",
    summary="生成推流节点配对码",
    response_model=ResponseSchema[dict],
)
async def app_agent_pair_token(
    request: Request,
    body: AgentPairTokenBody,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:create"]))],
) -> JSONResponse:
    redis = request.app.state.redis
    draft = await AppAgentService.create_pairing_token(
        redis,
        project_id=body.project_id,
        group_id=body.group_id,
        ttl_seconds=body.ttl_seconds,
        creator_id=auth.user.id if auth.user else None,
        creator_name=(auth.user.username if auth.user else "") or "",
    )
    payload = draft.pop("_payload")
    token = draft.pop("_token")
    custom_url = (body.server_url or "").strip()
    server_url = (
        AppAgentService.normalize_agent_server_url(custom_url)
        if custom_url
        else await AppAgentService.resolve_agent_server_url(request)
    )
    data = await AppAgentService.save_pairing_token(
        redis,
        token,
        payload,
        body.ttl_seconds,
        server_url=server_url,
    )
    return SuccessResponse(data=data, msg="配对码已生成")


@AppAgentUserRouter.get(
    "/list",
    summary="推流节点列表",
    response_model=ResponseSchema[list],
)
async def app_agent_list(
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:query"]))],
) -> JSONResponse:
    _ = auth
    return SuccessResponse(data=await AppAgentService.list_agents(db), msg="查询成功")


@AppAgentUserRouter.post(
    "/sweep-stale",
    summary="清理离线节点",
    response_model=ResponseSchema[dict],
)
async def app_agent_sweep_stale(
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:delete"]))],
) -> JSONResponse:
    _ = auth
    count = await AppAgentService.sweep_stale_agents(db)
    return SuccessResponse(data={"offlineCount": count}, msg="清理完成")


@AppAgentUserRouter.delete(
    "/{agent_id}",
    summary="删除推流节点",
    response_model=ResponseSchema[None],
)
async def app_agent_delete(
    db: Annotated[AsyncSession, Depends(db_getter)],
    agent_id: Annotated[int, Path(description="Agent ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:delete"]))],
) -> JSONResponse:
    _ = auth
    await AppAgentService.delete_agent(db, agent_id)
    return SuccessResponse(msg="节点已删除")


@AppAgentMachineRouter.post(
    "/register",
    summary="推流节点注册",
    response_model=ResponseSchema[dict],
)
async def app_agent_register(
    request: Request,
    body: AgentRegisterBody,
    db: Annotated[AsyncSession, Depends(db_getter)],
) -> JSONResponse:
    data = await AppAgentService.register_agent(db, request.app.state.redis, body)
    return SuccessResponse(data=data, msg="注册成功")


@AppAgentMachineRouter.post(
    "/heartbeat",
    summary="节点心跳",
    response_model=ResponseSchema[dict],
)
async def app_agent_heartbeat(
    request: Request,
    body: AgentHeartbeatBody,
    db: Annotated[AsyncSession, Depends(db_getter)],
    ctx: Annotated[AppAgentContext, Depends(get_app_agent_context)],
) -> JSONResponse:
    data = await AppAgentService.heartbeat(db, request.app.state.redis, ctx.agent, body)
    await AppAgentService.sweep_stale_agents(db)
    return SuccessResponse(data=data, msg="心跳成功")


@AppAgentMachineRouter.get(
    "/install-payload/{request_id}",
    summary="推流节点下载安装包",
)
async def app_agent_install_payload(
    request_id: Annotated[str, Path(description="安装请求 ID")],
    request: Request,
    ctx: Annotated[AppAgentContext, Depends(get_app_agent_context)],
) -> FileResponse:
    _ = ctx
    redis = request.app.state.redis
    path, meta = await load_install_payload_meta(redis, request_id)
    filename = str(meta.get("filename") or "app.apk")
    return FileResponse(path, filename=filename, media_type="application/octet-stream")


@AppAgentMachineRouter.post(
    "/offline",
    summary="节点下线",
    response_model=ResponseSchema[None],
)
async def app_agent_offline(
    db: Annotated[AsyncSession, Depends(db_getter)],
    ctx: Annotated[AppAgentContext, Depends(get_app_agent_context)],
) -> JSONResponse:
    await AppAgentService.agent_offline(db, ctx.agent)
    return SuccessResponse(msg="已下线")


@AppDeviceControlRouter.post(
    "/group-control/broadcast",
    summary="群控广播指令",
    response_model=ResponseSchema[dict],
)
async def app_device_group_control(
    body: GroupControlBody,
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    data = await broadcast_group_control(db, body.device_ids, body.control, auth)
    return SuccessResponse(data=data, msg="群控指令已下发")


@AppDeviceControlRouter.post(
    "/{device_id}/session/acquire",
    summary="获取云真机会话",
    response_model=ResponseSchema[dict],
)
async def app_device_session_acquire(
    request: Request,
    body: SessionAcquireBody,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    data = await acquire_session(
        db,
        request.app.state.redis,
        device_id,
        body,
        auth,
        device_brief_fn=AppAgentService._device_brief,
    )
    return SuccessResponse(data=data, msg="会话已建立")


@AppDeviceControlRouter.delete(
    "/{device_id}/session",
    summary="释放云真机会话",
    response_model=ResponseSchema[None],
)
async def app_device_session_release(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    await release_session(db, request.app.state.redis, device_id, auth)
    return SuccessResponse(msg="会话已释放")


@AppDeviceControlRouter.get(
    "/{device_id}/session",
    summary="查询云真机会话",
    response_model=ResponseSchema[dict],
)
async def app_device_session_get(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:query"]))],
) -> JSONResponse:
    _ = auth
    session = await get_session(request.app.state.redis, device_id)
    return SuccessResponse(data=session or {}, msg="查询成功")


@AppDeviceControlRouter.post(
    "/{device_id}/control",
    summary="发送云真机操作指令",
    response_model=ResponseSchema[dict],
)
async def app_device_control(
    request: Request,
    body: DeviceControlBody,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    data = await send_control(db, request.app.state.redis, device_id, body, auth)
    return SuccessResponse(data=data, msg="指令已下发")


@AppDeviceControlRouter.get(
    "/{device_id}/screenshot",
    summary="获取设备截屏",
    response_model=ResponseSchema[dict],
)
async def app_device_screenshot(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:query"]))],
) -> JSONResponse:
    data = await request_screenshot(db, request.app.state.redis, device_id, auth)
    return SuccessResponse(data=data, msg="截屏成功")


@AppDeviceControlRouter.get(
    "/{device_id}/apps",
    summary="获取设备已安装应用",
    response_model=ResponseSchema[dict],
)
async def app_device_apps(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:query"]))],
) -> JSONResponse:
    apps = await request_app_list(db, request.app.state.redis, device_id, auth)
    return SuccessResponse(data={"apps": apps}, msg="查询成功")


@AppDeviceControlRouter.post(
    "/{device_id}/apps/launch",
    summary="启动设备应用",
    response_model=ResponseSchema[dict],
)
async def app_device_launch_app(
    request: Request,
    body: LaunchAppBody,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    data = await launch_app(db, request.app.state.redis, device_id, body, auth)
    return SuccessResponse(data=data, msg="应用启动指令已下发")


@AppDeviceControlRouter.post(
    "/{device_id}/apps/install",
    summary="上传并安装应用包",
    response_model=ResponseSchema[dict],
)
async def app_device_install_app(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
    file: UploadFile = File(...),
) -> JSONResponse:
    raw = await file.read()
    if not raw:
        raise CustomException(msg="文件为空", status_code=400)
    if len(raw) > 120 * 1024 * 1024:
        raise CustomException(msg="安装包不能超过 120MB", status_code=400)
    filename = (file.filename or "app.apk").strip()
    data = await install_app(
        db,
        request.app.state.redis,
        device_id,
        auth,
        filename=filename,
        content=raw,
    )
    return SuccessResponse(data=data, msg="安装完成" if data.get("ok") else "安装失败")


@AppDeviceControlRouter.post(
    "/{device_id}/shell",
    summary="执行 Shell 命令",
    response_model=ResponseSchema[dict],
)
async def app_device_shell(
    request: Request,
    body: ShellExecBody,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    data = await exec_shell(
        db,
        request.app.state.redis,
        device_id,
        auth,
        command=body.command,
        timeout_ms=body.timeout_ms,
    )
    return SuccessResponse(data=data, msg="执行完成")


@AppDeviceControlRouter.post(
    "/{device_id}/adb",
    summary="执行 ADB 命令",
    response_model=ResponseSchema[dict],
)
async def app_device_adb(
    request: Request,
    body: AdbExecBody,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    data = await exec_adb(
        db,
        request.app.state.redis,
        device_id,
        auth,
        args=body.args,
        timeout_ms=body.timeout_ms,
    )
    return SuccessResponse(data=data, msg="执行完成")


@AppDeviceControlRouter.post(
    "/{device_id}/performance/sample",
    summary="采样设备性能",
    response_model=ResponseSchema[dict],
)
async def app_device_perf_sample(
    request: Request,
    body: PerfSampleBody,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:query"]))],
) -> JSONResponse:
    data = await sample_performance(
        db,
        request.app.state.redis,
        device_id,
        auth,
        package_name=body.package_name,
    )
    return SuccessResponse(data=data, msg="采样完成")


@AppDeviceControlRouter.post(
    "/{device_id}/logcat/start",
    summary="开始 Logcat 采集",
    response_model=ResponseSchema[dict],
)
async def app_device_logcat_start(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    data = await start_logcat(db, request.app.state.redis, device_id, auth)
    return SuccessResponse(data=data, msg="Logcat 已启动")


@AppDeviceControlRouter.post(
    "/{device_id}/logcat/stop",
    summary="停止 Logcat 采集",
    response_model=ResponseSchema[dict],
)
async def app_device_logcat_stop(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    db: Annotated[AsyncSession, Depends(db_getter)],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:update"]))],
) -> JSONResponse:
    data = await stop_logcat(db, request.app.state.redis, device_id, auth)
    return SuccessResponse(data=data, msg="Logcat 已停止")


@AppDeviceControlRouter.get(
    "/{device_id}/logcat/lines",
    summary="获取 Logcat 日志",
    response_model=ResponseSchema[dict],
)
async def app_device_logcat_lines(
    request: Request,
    device_id: Annotated[int, Path(description="设备ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:device:query"]))],
    offset: Annotated[int, Query(ge=0)] = 0,
) -> JSONResponse:
    _ = auth
    data = await fetch_logcat_lines(request.app.state.redis, device_id, offset=offset)
    return SuccessResponse(data=data, msg="查询成功")
