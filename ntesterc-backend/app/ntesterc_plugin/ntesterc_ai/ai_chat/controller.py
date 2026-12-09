# -*- coding: utf-8 -*-
# @author: ntesterc

import asyncio
import json
import math

from fastapi import APIRouter, Body, Depends, Path, Request, status
from fastapi.responses import JSONResponse, StreamingResponse
from redis.asyncio.client import Redis

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_base_schema import BatchSetAvailable
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_deps import redis_getter
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log
from app.integrations.redis import RedisCURD
from app.ntesterc_plugin.ntesterc_ai.agno.agno_provider import AgnoProvider
from app.ntesterc_plugin.ntesterc_ai.model_crypto import decrypt_aisaas_api_key
from app.ntesterc_plugin.ntesterc_apitest.ai_orchestration.service import ApiAutoAiOrchestrationService
from app.ntesterc_plugin.ntesterc_uitest.ai_orchestration.service import UiAutoAiOrchestrationService
from .schema import (
    AiChatCompletionSchema,
    AiChatCompletionSaveSchema,
    AiChatCompletionStopSchema,
    AiChatCreateSchema,
    AiChatQueryParam,
    AiChatUpdateSchema,
)
from .service import AiChatService
from .stream_manager import AiChatStreamManager

AiChatRouter = APIRouter(prefix="/ai_chat", tags=["ai_chat模块"])

# 未传 context_length 时的默认上下文预算；历史裁剪会为 system/工具/schema 预留 prefix_reserve
DEFAULT_CONTEXT_LENGTH = 8192


def _get_auth_user_id(auth: AuthSchema) -> int:
    return auth.user.id if auth.user else 0


def _estimate_message_tokens(message: dict[str, str]) -> int:
    content = str(message.get("content") or "")
    if not content:
        return 0

    ascii_count = sum(1 for char in content if ord(char) < 128)
    non_ascii_count = len(content) - ascii_count
    return max(1, non_ascii_count + math.ceil(ascii_count / 4) + 8)


def _resolve_context_length(data: AiChatCompletionSchema, provider_info: dict) -> int:
    if data.context_length and data.context_length >= 512:
        return int(data.context_length)

    model_info = provider_info.get("model_info")
    if isinstance(model_info, dict):
        limit = model_info.get("limit") if isinstance(model_info.get("limit"), dict) else {}
        ctx = limit.get("context") or model_info.get("contextLength") or model_info.get("context_length")
        if ctx is not None:
            try:
                return max(512, min(int(ctx), 128000))
            except (TypeError, ValueError):
                pass
    return DEFAULT_CONTEXT_LENGTH


def _estimate_prefix_reserve(
        system_prompt: str,
        external_tools: list[str],
        internal_tools: list[str],
        active_skills: list[str],
        mcp_configs: list[dict],
) -> int:
    """为 system prompt、工具 schema、skills 等固定前缀预留 token，避免历史占满预算。"""
    reserve = 1536
    if system_prompt:
        reserve += min(_estimate_message_tokens({"role": "system", "content": system_prompt}), 3500)
    tool_count = len(external_tools or []) + len(internal_tools or []) + len(mcp_configs or [])
    reserve += min(tool_count * 220, 4500)
    reserve += min(len(active_skills or []) * 900, 3600)
    return min(reserve, 14000)


def _clip_message_context(
        messages: list[dict[str, str]],
        context_length: int,
        prefix_reserve: int = 2048,
) -> list[dict[str, str]]:
    if not messages:
        return []

    max_context_length = max(512, context_length)
    response_reserve = max(256, min(2048, max_context_length // 4))
    prompt_budget = max(512, max_context_length - response_reserve - max(0, prefix_reserve))

    system_messages = [message for message in messages if message.get("role") == "system"]
    dialogue_messages = [message for message in messages if message.get("role") != "system"]

    selected_system_messages: list[dict[str, str]] = []
    used_tokens = 0
    for message in reversed(system_messages):
        message_tokens = _estimate_message_tokens(message)
        if selected_system_messages and used_tokens + message_tokens > prompt_budget:
            continue
        selected_system_messages.append(message)
        used_tokens += message_tokens
    selected_system_messages.reverse()

    if not dialogue_messages:
        return selected_system_messages

    selected_dialogue_messages: list[dict[str, str]] = []
    latest_message = dialogue_messages[-1]
    latest_tokens = _estimate_message_tokens(latest_message)
    selected_dialogue_messages.append(latest_message)
    used_tokens += latest_tokens

    for message in reversed(dialogue_messages[:-1]):
        message_tokens = _estimate_message_tokens(message)
        if used_tokens + message_tokens > prompt_budget:
            continue
        selected_dialogue_messages.append(message)
        used_tokens += message_tokens

    selected_dialogue_messages.reverse()
    return [*selected_system_messages, *selected_dialogue_messages]


def _estimate_messages_tokens(messages: list[dict[str, str]]) -> int:
    return sum(_estimate_message_tokens(message) for message in messages)


def _clip_with_savings(
        messages: list[dict[str, str]],
        context_length: int,
        prefix_reserve: int,
) -> tuple[list[dict[str, str]], int]:
    original_tokens = _estimate_messages_tokens(messages)
    clipped = _clip_message_context(messages, context_length, prefix_reserve)
    clipped_tokens = _estimate_messages_tokens(clipped)
    return clipped, max(0, original_tokens - clipped_tokens)


async def _build_message_context(
        auth: AuthSchema,
        data: AiChatCompletionSchema,
        context_length: int,
        prefix_reserve: int,
) -> tuple[list[dict[str, str]], int]:
    incoming_content = str(data.userMessage.text or "").strip()
    if not incoming_content:
        raw_content = data.userMessage.content
        if isinstance(raw_content, str):
            incoming_content = raw_content.strip()
        elif isinstance(raw_content, list):
            content_parts = [
                str(item.get("text") or "").strip()
                for item in raw_content
                if isinstance(item, dict)
            ]
            incoming_content = "\n".join(part for part in content_parts if part).strip()

    incoming_messages = [{"role": "user", "content": incoming_content}] if incoming_content else []

    if (data.conversation_id or 0) <= 0 or len(incoming_messages) > 1:
        return _clip_with_savings(incoming_messages, context_length, prefix_reserve)

    history_messages = await AiChatService.get_conversation_message_context(
        auth=auth,
        conversation_id=data.conversation_id or 0,
    )
    if not incoming_messages:
        return _clip_with_savings(history_messages, context_length, prefix_reserve)

    latest_message = incoming_messages[-1]
    if history_messages:
        latest_history = history_messages[-1]
        if latest_history.get("role") == latest_message.get("role") and latest_history.get(
                "content"
        ) == latest_message.get("content"):
            return _clip_with_savings(history_messages, context_length, prefix_reserve)

    return _clip_with_savings(
        [*history_messages, *incoming_messages],
        context_length,
        prefix_reserve,
    )


@AiChatRouter.get("/detail/{id}", summary="获取ai_chat详情", description="获取ai_chat详情")
async def get_ai_chat_detail_controller(
        id: int = Path(..., description="ID"),
        auth: AuthSchema = Depends(AuthPermission()),
) -> JSONResponse:
    """获取ai_chat详情接口"""
    result_dict = await AiChatService.detail_ai_chat_service(auth=auth, id=id)
    log.info(f"获取ai_chat详情成功 {id}")
    return SuccessResponse(data=result_dict, msg="获取ai_chat详情成功")


@AiChatRouter.get("/list", summary="查询ai_chat列表", description="查询ai_chat列表")
async def get_ai_chat_list_controller(
        page: PaginationQueryParam = Depends(),
        search: AiChatQueryParam = Depends(),
        auth: AuthSchema = Depends(AuthPermission()),
) -> JSONResponse:
    """查询ai_chat列表接口（数据库分页）"""
    if search.status is None:
        search.status = "0"
    result_dict = await AiChatService.page_ai_chat_service(
        auth=auth,
        page_no=page.page_no if page.page_no is not None else 1,
        page_size=page.page_size if page.page_size is not None else 10,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询ai_chat列表成功")
    return SuccessResponse(data=result_dict, msg="查询ai_chat列表成功")


@AiChatRouter.post("/create", summary="创建ai_chat", description="创建ai_chat")
async def create_ai_chat_controller(
        data: AiChatCreateSchema,
        auth: AuthSchema = Depends(AuthPermission()),
) -> JSONResponse:
    """创建ai_chat接口"""
    result_dict = await AiChatService.create_ai_chat_service(auth=auth, data=data)
    log.info("创建ai_chat成功")
    return SuccessResponse(data=result_dict, msg="创建ai_chat成功")


@AiChatRouter.post("/chat/completions", summary="AI对话接口", description="AI对话接口")
async def chat_completions(
        request: Request,
        auth: AuthSchema = Depends(AuthPermission(check_data_scope=False)),
) -> StreamingResponse:
    """AI对话接口"""
    data, file_markdowns = await AiChatService.resolve_chat_completion_request_service(request)
    await AiChatService.save_user_message_from_completion_service(
        auth=auth,
        data=data,
        file_markdowns=file_markdowns,
    )
    system_prompt = data.system_prompt or ""
    external_tools: list[str] = []
    active_skills: list[str] = []
    internal_tools: list[str] = []
    knowledge_dataset_ids: list[str] = []
    mcp_extra_headers: dict[str, str] = {}
    agent_detail = await AiChatService.get_agent_by_conversation(
        auth=auth,
        conversation_id=data.conversation_id,
    )
    if agent_detail is not None:
        agent_prompt = agent_detail.get("prompt_template")
        if agent_prompt:
            system_prompt = agent_prompt
        mcp_config = AiChatService.extract_agent_mcp_config(agent_detail)
        external_tools = AiChatService._deduplicate_str_list(mcp_config.get("externalTools"))
        active_skills = AiChatService._deduplicate_str_list(mcp_config.get("activeSkills"))
        internal_tools = AiChatService._deduplicate_str_list(mcp_config.get("internalTools"))
        knowledge_dataset_ids = AiChatService.extract_agent_knowledge_dataset_ids(agent_detail)

    api_project_id = data.userMessage.api_project_id
    ui_project_id = data.userMessage.ui_project_id
    if api_project_id:
        try:
            project_ctx = await ApiAutoAiOrchestrationService.get_project_context(
                auth=auth, project_id=int(api_project_id)
            )
            context_msg = ApiAutoAiOrchestrationService.build_project_context_message(project_ctx)
            system_prompt = f"{context_msg}\n\n{system_prompt}".strip()
        except Exception as exc:
            log.warning("注入接口自动化项目上下文失败: %s", exc)

    if ui_project_id:
        try:
            project_ctx = await UiAutoAiOrchestrationService.get_project_context(
                auth=auth, project_id=int(ui_project_id)
            )
            context_msg = UiAutoAiOrchestrationService.build_project_context_message(project_ctx)
            system_prompt = f"{context_msg}\n\n{system_prompt}".strip()
        except Exception as exc:
            log.warning("注入 UI 自动化项目上下文失败: %s", exc)

    if data.conversation_id:
        mcp_extra_headers["X-AI-Conversation-Id"] = str(data.conversation_id)
    provider_info = await AiChatService.get_provider_model_info(
        auth=auth,
        provider=data.provider,
        model=data.model,
    )
    api_key = decrypt_aisaas_api_key(provider_info.get("apiKey")).strip()
    if not api_key:
        raise CustomException(
            msg="模型 API Key 未配置或解密失败，请在「AI资源配置 → 模型」填写 DeepSeek API Key 并保存",
            status_code=status.HTTP_400_BAD_REQUEST,
        )
    mcp_configs = await AiChatService.get_enabled_mcp_configs(auth=auth, names=external_tools)
    mcp_configs = AiChatService.append_builtin_knowledge_mcp_config(
        mcp_configs=mcp_configs,
        knowledge_dataset_ids=knowledge_dataset_ids,
    )

    context_length = _resolve_context_length(data=data, provider_info=provider_info)
    prefix_reserve = _estimate_prefix_reserve(
        system_prompt=system_prompt,
        external_tools=external_tools,
        internal_tools=internal_tools,
        active_skills=active_skills,
        mcp_configs=mcp_configs,
    )

    client = AgnoProvider(
        provider=data.provider,
        model=data.model,
        api_key=api_key,
        base_url=provider_info.get("baseUrl"),
        temperature=data.temperature,
    )

    user_id = _get_auth_user_id(auth)
    message_context, context_saved_tokens = await _build_message_context(
        auth=auth,
        data=data,
        context_length=context_length,
        prefix_reserve=prefix_reserve,
    )

    async def generate():
        stream_task = asyncio.current_task()
        if stream_task is not None:
            await AiChatStreamManager.register(
                user_id=user_id,
                conversation_id=data.conversation_id,
                task=stream_task,
            )

        yielded = 0
        try:
            async for payload in client.agent(
                    message_context,
                    system_prompt=system_prompt,
                    file_markdowns=file_markdowns,
                    mcp_configs=mcp_configs,
                    active_skills=active_skills,
                    internal_tools=internal_tools,
                    conversation_id=data.conversation_id,
                    authorization=request.headers.get("Authorization"),
                    mcp_extra_headers=mcp_extra_headers,
                    response_schema=data.response_schema.model_dump(exclude_none=True) if data.response_schema else None,
                    auth=auth,
                    enable_reasoning=bool(data.userMessage.think),
                    api_project_id=int(api_project_id) if api_project_id else None,
                    ui_project_id=int(ui_project_id) if ui_project_id else None,
            ):
                if not payload:
                    continue
                usage = payload.get("usage")
                if isinstance(usage, dict):
                    provider_cached = int(
                        usage.get("provider_cached_tokens") or usage.get("cached_tokens") or 0
                    )
                    usage["context_saved_tokens"] = context_saved_tokens
                    usage["provider_cached_tokens"] = provider_cached
                    usage["cached_tokens"] = provider_cached + context_saved_tokens
                yielded += 1
                if yielded == 1:
                    log.info(
                        "AI对话开始输出: user_id={} conversation_id={}",
                        user_id,
                        data.conversation_id,
                    )
                yield f"data: {json.dumps(payload, ensure_ascii=False)}\n\n"
            log.info(
                "AI对话流正常结束: user_id={} conversation_id={} chunks={}",
                user_id,
                data.conversation_id,
                yielded,
            )
        except asyncio.CancelledError:
            disconnected = False
            try:
                disconnected = await request.is_disconnected()
            except Exception:
                disconnected = False
            if disconnected:
                log.info(
                    "AI对话已停止(客户端断开): user_id={} conversation_id={} chunks={}",
                    user_id,
                    data.conversation_id,
                    yielded,
                )
            else:
                log.info(
                    "AI对话已停止(服务端取消，常见于 MCP SSE 心跳竞态/重复流): user_id={} conversation_id={} chunks={}",
                    user_id,
                    data.conversation_id,
                    yielded,
                )
            return
        finally:
            await AiChatStreamManager.unregister(
                user_id=user_id,
                conversation_id=data.conversation_id,
                task=stream_task,
            )

        yield "data: [DONE]\n\n"

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "Connection": "keep-alive",
            "X-Accel-Buffering": "no",
        },
    )


@AiChatRouter.post("/chat/completions/save", summary="保存AI对话消息", description="保存AI对话消息")
async def save_chat_completions(
        data: AiChatCompletionSaveSchema,
        auth: AuthSchema = Depends(AuthPermission()),
) -> JSONResponse:
    """保存AI对话消息接口"""
    result_dict = await AiChatService.save_chat_completion_message_service(auth=auth, data=data)
    log.info("保存AI对话消息成功: chat_id=%s", data.conversation_id)
    return SuccessResponse(data=result_dict, msg="保存AI对话消息成功")


@AiChatRouter.post("/chat/completions/stop", summary="停止AI对话", description="停止AI对话")
async def stop_chat_completions(
        data: AiChatCompletionStopSchema,
        auth: AuthSchema = Depends(AuthPermission()),
) -> JSONResponse:
    """停止AI对话接口"""
    stopped = await AiChatStreamManager.cancel(
        user_id=_get_auth_user_id(auth),
        conversation_id=data.conversation_id,
    )
    msg = "停止AI对话成功" if stopped else "当前无进行中的AI对话"
    log.info(
        "%s: user_id=%s conversation_id=%s", msg, _get_auth_user_id(auth), data.conversation_id
    )
    return SuccessResponse(
        data={"conversation_id": data.conversation_id, "stopped": stopped}, msg=msg
    )


@AiChatRouter.put("/update/{id}", summary="修改ai_chat", description="修改ai_chat")
async def update_ai_chat_controller(
        data: AiChatUpdateSchema,
        id: int = Path(..., description="ID"),
        auth: AuthSchema = Depends(AuthPermission()),
) -> JSONResponse:
    """修改ai_chat接口"""
    result_dict = await AiChatService.update_ai_chat_service(auth=auth, id=id, data=data)
    log.info("修改ai_chat成功")
    return SuccessResponse(data=result_dict, msg="修改ai_chat成功")


@AiChatRouter.delete("/delete", summary="删除ai_chat", description="删除ai_chat")
async def delete_ai_chat_controller(
        ids: list[int] = Body(..., description="ID列表"),
        auth: AuthSchema = Depends(AuthPermission()),
) -> JSONResponse:
    """删除ai_chat接口"""
    await AiChatService.delete_ai_chat_service(auth=auth, ids=ids)
    log.info(f"删除ai_chat成功: {ids}")
    return SuccessResponse(msg="删除ai_chat成功")


@AiChatRouter.patch(
    "/available/setting", summary="批量修改ai_chat状态", description="批量修改ai_chat状态"
)
async def batch_set_available_ai_chat_controller(
        data: BatchSetAvailable, auth: AuthSchema = Depends(AuthPermission())
) -> JSONResponse:
    """批量修改ai_chat状态接口"""
    await AiChatService.set_available_ai_chat_service(auth=auth, data=data)
    log.info(f"批量修改ai_chat状态成功: {data.ids}")
    return SuccessResponse(msg="批量修改ai_chat状态成功")


@AiChatRouter.get("/stats", summary="获取统计数据", description="获取AI模块统计数据，支持缓存")
async def get_stats_controller(
        force_refresh: bool = False,
        auth: AuthSchema = Depends(AuthPermission()),
        redis: Redis = Depends(redis_getter),
) -> JSONResponse:
    """获取统计数据接口"""
    cache_key = "ai_stats"
    redis_crud = RedisCURD(redis)

    # 检查缓存是否有效（5分钟内）
    if not force_refresh:
        cached_data = await redis_crud.get(cache_key)
        if cached_data:
            import json
            try:
                result_dict = json.loads(cached_data)
                log.info("使用缓存的统计数据")
                return SuccessResponse(data=result_dict, msg="获取统计数据成功")
            except json.JSONDecodeError:
                log.error("解析缓存数据失败")

    # 获取最新统计数据
    result_dict = await AiChatService.get_stats_service(auth=auth)
    # 更新缓存，设置5分钟过期
    await redis_crud.set(cache_key, result_dict, expire=300)
    log.info("获取最新统计数据成功")
    return SuccessResponse(data=result_dict, msg="获取统计数据成功")
