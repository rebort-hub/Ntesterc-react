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
    UiRecorderDebugAgentResultSchema,
    UiRecorderDebugExecuteSchema,
    UiRecorderDebugStartSchema,
    UiRecorderEmbedBrowserSchema,
    UiRecorderEmbedPointerSchema,
    UiRecorderEmbedStartSchema,
    UiRecorderEmbedStopSchema,
    UiRecorderImportSchema,
    UiRecorderImportScriptSchema,
    UiRecorderParseScriptSchema,
    UiRecorderSessionCreateSchema,
    UiRecorderSessionOutSchema,
    UiRecorderSessionQueryParam,
    UiRecorderStepBatchPushSchema,
    UiRecorderStepUpdateSchema,
)
from .service import UiRecorderService

UiRecorderRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/recorder",
    tags=["UI步骤录制"],
)


@UiRecorderRouter.post(
    "/session/create",
    summary="创建 Chrome 插件录制会话",
    response_model=ResponseSchema[dict],
)
async def create_ui_recorder_session_controller(
    data: UiRecorderSessionCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:create"]))],
) -> JSONResponse:
    result = await UiRecorderService.create_session_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建录制会话成功")


@UiRecorderRouter.get(
    "/session/list",
    summary="录制会话列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_ui_recorder_session_controller(
    search: Annotated[UiRecorderSessionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:query"]))],
) -> JSONResponse:
    result = await UiRecorderService.list_sessions_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询录制会话成功")


@UiRecorderRouter.get(
    "/session/{session_key}/steps",
    summary="录制步骤列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_ui_recorder_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:query"]))],
) -> JSONResponse:
    result = await UiRecorderService.list_steps_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="查询录制步骤成功")


@UiRecorderRouter.post(
    "/session/{session_key}/steps/push",
    summary="手动追加录制步骤",
    response_model=ResponseSchema[dict],
)
async def push_ui_recorder_steps_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderStepBatchPushSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    result = await UiRecorderService.push_steps_service(auth=auth, session_key=session_key, data=data)
    return SuccessResponse(data=result, msg="追加步骤成功")


@UiRecorderRouter.patch(
    "/session/{session_key}/steps/{step_id}",
    summary="更新录制步骤",
    response_model=ResponseSchema[dict],
)
async def update_ui_recorder_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    step_id: Annotated[int, Path(description="步骤ID")],
    data: UiRecorderStepUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    result = await UiRecorderService.update_step_service(
        auth=auth, session_key=session_key, step_id=step_id, data=data
    )
    return SuccessResponse(data=result, msg="更新步骤成功")


@UiRecorderRouter.delete(
    "/session/{session_key}/steps/{step_id}",
    summary="删除录制步骤",
    response_model=ResponseSchema[dict],
)
async def delete_ui_recorder_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    step_id: Annotated[int, Path(description="步骤ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    result = await UiRecorderService.delete_step_service(
        auth=auth, session_key=session_key, step_id=step_id
    )
    return SuccessResponse(data=result, msg="删除步骤成功")


@UiRecorderRouter.delete(
    "/session/{session_key}/steps",
    summary="清空录制步骤",
    response_model=ResponseSchema[dict],
)
async def clear_ui_recorder_steps_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    result = await UiRecorderService.clear_steps_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="已清空录制步骤")


@UiRecorderRouter.post(
    "/session/{session_key}/close",
    summary="关闭录制会话",
    response_model=ResponseSchema[dict],
)
async def close_ui_recorder_session_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    result = await UiRecorderService.close_session_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="关闭录制会话成功")


@UiRecorderRouter.delete(
    "/session/{session_key}",
    summary="删除录制会话",
    response_model=ResponseSchema[bool],
)
async def delete_ui_recorder_session_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:delete"]))],
) -> JSONResponse:
    result = await UiRecorderService.delete_session_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="删除录制会话成功")


@UiRecorderRouter.get(
    "/codegen/presets",
    summary="Playwright codegen 输出格式预设",
    response_model=ResponseSchema[dict],
)
async def list_codegen_presets_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:query"]))],
) -> JSONResponse:
    result = await UiRecorderService.list_codegen_presets_service()
    return SuccessResponse(data=result, msg="查询 codegen 预设成功")


@UiRecorderRouter.post(
    "/codegen/parse",
    summary="预览解析 Playwright codegen 脚本",
    response_model=ResponseSchema[dict],
)
async def parse_codegen_script_controller(
    data: UiRecorderParseScriptSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:query"]))],
) -> JSONResponse:
    result = await UiRecorderService.parse_codegen_script_service(data.script)
    return SuccessResponse(data=result, msg="解析成功")


@UiRecorderRouter.get(
    "/codegen/command",
    summary="生成 Playwright codegen 命令",
    response_model=ResponseSchema[dict],
)
async def build_codegen_command_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:query"]))],
    url: str = "",
    target: str = "playwright-test",
    output_file: str = "recorded.spec.ts",
) -> JSONResponse:
    result = UiRecorderService.build_codegen_command_service(
        url=url, target=target, output_file=output_file
    )
    return SuccessResponse(data=result, msg="生成命令成功")


@UiRecorderRouter.post(
    "/session/{session_key}/import-script",
    summary="将 Playwright codegen 脚本导入录制会话",
    response_model=ResponseSchema[dict],
)
async def import_codegen_script_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderImportScriptSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    result = await UiRecorderService.import_codegen_script_service(
        auth=auth,
        session_key=session_key,
        script=data.script,
        replace_existing=data.replace_existing,
    )
    return SuccessResponse(data=result, msg="导入 codegen 脚本成功")


@UiRecorderRouter.post(
    "/session/{session_key}/embed/start",
    summary="启动服务端/Agent 嵌入式录制",
    response_model=ResponseSchema[dict],
)
async def start_embed_recording_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderEmbedStartSchema,
    request: Request,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    redis = getattr(request.app.state, "redis", None)
    result = await UiRecorderService.start_embed_recording_service(
        auth=auth,
        session_key=session_key,
        url=data.url,
        agent_id=data.agent_id,
        browser_remote_id=data.browser_remote_id,
        cdp_url=data.cdp_url,
        headless=data.headless,
        redis=redis,
    )
    return SuccessResponse(data=result, msg="嵌入式录制已启动")


@UiRecorderRouter.post(
    "/session/{session_key}/embed/poll",
    summary="轮询嵌入式录制步骤",
    response_model=ResponseSchema[dict],
)
async def poll_embed_recording_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:query"]))],
) -> JSONResponse:
    result = await UiRecorderService.poll_embed_recording_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="轮询成功")


@UiRecorderRouter.post(
    "/session/{session_key}/embed/capture-elements",
    summary="抓取当前页面元素（用于高亮拾取）",
    response_model=ResponseSchema[dict],
)
async def capture_embed_elements_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:query"]))],
    limit: int = 200,
) -> JSONResponse:
    result = await UiRecorderService.capture_embed_elements_service(auth=auth, session_key=session_key, limit=limit)
    return SuccessResponse(data=result, msg="抓取元素成功")


@UiRecorderRouter.post(
    "/session/{session_key}/embed/browser",
    summary="嵌入式浏览器导航与标签控制",
    response_model=ResponseSchema[dict],
)
async def embed_browser_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderEmbedBrowserSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    result = await UiRecorderService.embed_browser_service(
        auth=auth,
        session_key=session_key,
        action=data.action,
        url=data.url,
        index=data.index,
    )
    return SuccessResponse(data=result, msg="浏览器操作成功")


@UiRecorderRouter.post(
    "/session/{session_key}/embed/pointer",
    summary="实时画面坐标反控（点击录制/拾取）",
    response_model=ResponseSchema[dict],
)
async def embed_pointer_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderEmbedPointerSchema,
    request: Request,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    redis = getattr(request.app.state, "redis", None)
    result = await UiRecorderService.embed_pointer_service(
        auth=auth, session_key=session_key, data=data, redis=redis
    )
    return SuccessResponse(data=result, msg="反控指令已处理")


@UiRecorderRouter.post(
    "/session/{session_key}/embed/stop",
    summary="停止嵌入式录制",
    response_model=ResponseSchema[dict],
)
async def stop_embed_recording_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderEmbedStopSchema,
    request: Request,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    redis = getattr(request.app.state, "redis", None)
    result = await UiRecorderService.stop_embed_recording_service(
        auth=auth,
        session_key=session_key,
        agent_id=data.agent_id,
        redis=redis,
    )
    return SuccessResponse(data=result, msg="嵌入式录制已停止")


@UiRecorderRouter.post(
    "/session/{session_key}/export-flow",
    summary="导出录制步骤为编排草稿（不创建用例）",
    response_model=ResponseSchema[dict],
)
async def export_recorder_flow_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:query"]))],
) -> JSONResponse:
    result = await UiRecorderService.export_flow_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="导出编排草稿成功")


@UiRecorderRouter.post(
    "/session/{session_key}/debug/start",
    summary="开始录制步骤调试",
    response_model=ResponseSchema[dict],
)
async def start_recorder_debug_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderDebugStartSchema,
    request: Request,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    redis = getattr(request.app.state, "redis", None)
    result = await UiRecorderService.debug_start_service(
        auth=auth, session_key=session_key, url=data.url, redis=redis
    )
    return SuccessResponse(data=result, msg="调试已启动")


@UiRecorderRouter.post(
    "/session/{session_key}/debug/execute",
    summary="单步执行录制步骤",
    response_model=ResponseSchema[dict],
)
async def execute_recorder_debug_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderDebugExecuteSchema,
    request: Request,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    redis = getattr(request.app.state, "redis", None)
    result = await UiRecorderService.debug_execute_step_service(
        auth=auth, session_key=session_key, data=data, redis=redis
    )
    return SuccessResponse(data=result, msg="步骤执行完成")


@UiRecorderRouter.post(
    "/session/{session_key}/debug/stop",
    summary="停止录制步骤调试",
    response_model=ResponseSchema[dict],
)
async def stop_recorder_debug_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    result = await UiRecorderService.debug_stop_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="调试已停止")


@UiRecorderRouter.post(
    "/session/{session_key}/debug/reset",
    summary="重置录制步骤调试状态",
    response_model=ResponseSchema[dict],
)
async def reset_recorder_debug_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:update"]))],
) -> JSONResponse:
    result = await UiRecorderService.debug_reset_service(auth=auth, session_key=session_key)
    return SuccessResponse(data=result, msg="调试已重置")


@UiRecorderRouter.post(
    "/session/{session_key}/import",
    summary="将录制步骤导入为 UI 用例",
    response_model=ResponseSchema[dict],
)
async def import_ui_recorder_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderImportSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:recorder:import"]))],
) -> JSONResponse:
    result = await UiRecorderService.import_steps_service(auth=auth, session_key=session_key, data=data)
    return SuccessResponse(data=result, msg="导入录制步骤成功")


UiRecorderPushRouter = APIRouter(
    prefix="/recorder",
    tags=["UI步骤录制插件推送"],
)


@UiRecorderPushRouter.post(
    "/push/{session_key}",
    summary="Chrome 插件推送录制步骤（公开）",
    response_model=ResponseSchema[dict],
)
async def push_ui_recorder_step_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderStepBatchPushSchema,
    db: Annotated[AsyncSession, Depends(db_getter)],
    x_recorder_token: Annotated[str | None, Header(alias="X-Recorder-Token")] = None,
) -> JSONResponse:
    result = await UiRecorderService.push_steps_public_service(
        db, session_key=session_key, data=data, recorder_token=x_recorder_token
    )
    return SuccessResponse(data=result, msg="推送成功")


@UiRecorderPushRouter.post(
    "/debug-result/{session_key}",
    summary="Agent 回传调试单步结果（公开）",
    response_model=ResponseSchema[dict],
)
async def push_recorder_debug_result_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderDebugAgentResultSchema,
    request: Request,
    db: Annotated[AsyncSession, Depends(db_getter)],
    x_recorder_token: Annotated[str | None, Header(alias="X-Recorder-Token")] = None,
) -> JSONResponse:
    redis = getattr(request.app.state, "redis", None)
    result = await UiRecorderService.store_agent_debug_result_public_service(
        db,
        session_key=session_key,
        recorder_token=x_recorder_token,
        data=data,
        redis=redis,
    )
    return SuccessResponse(data=result, msg="调试结果已回传")


@UiRecorderPushRouter.post(
    "/debug-result/{session_key}",
    summary="Agent 回传调试单步结果（公开）",
    response_model=ResponseSchema[dict],
)
async def push_recorder_debug_result_controller(
    session_key: Annotated[str, Path(description="会话Key")],
    data: UiRecorderDebugAgentResultSchema,
    request: Request,
    db: Annotated[AsyncSession, Depends(db_getter)],
    x_recorder_token: Annotated[str | None, Header(alias="X-Recorder-Token")] = None,
) -> JSONResponse:
    redis = getattr(request.app.state, "redis", None)
    result = await UiRecorderService.store_agent_debug_result_public_service(
        db,
        session_key=session_key,
        recorder_token=x_recorder_token,
        data=data,
        redis=redis,
    )
    return SuccessResponse(data=result, msg="调试结果已回传")
