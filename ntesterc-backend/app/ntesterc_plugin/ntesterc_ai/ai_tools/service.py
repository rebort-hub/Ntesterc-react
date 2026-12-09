# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from agno.tools import Toolkit
from agno.tools.function import Function

from app.integrations.redis import RedisCURD
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_plugin.ntesterc_ai.ai_tools.config import base_tool_list

try:
    from openharness.tools.base import BaseTool, ToolExecutionContext, ToolResult

    _OPENHARNESS_AVAILABLE = True
except ImportError:
    BaseTool = Any  # type: ignore[misc, assignment]
    ToolExecutionContext = Any  # type: ignore[misc, assignment]
    ToolResult = Any  # type: ignore[misc, assignment]
    _OPENHARNESS_AVAILABLE = False


class AIToolsService:
    """AI 内置工具管理。"""

    @classmethod
    def adapt_openharness_tool(
        cls,
        tool: Any,
        cwd: Path,
        metadata: dict[str, Any] | None = None,
    ) -> Function:
        if not _OPENHARNESS_AVAILABLE:
            raise RuntimeError("openharness 未安装，无法适配工具")

        async def wrapper(**kwargs) -> str:
            try:
                arguments = tool.input_model(**kwargs)
            except Exception as e:
                return f"参数构造失败: {e}"
            ctx = ToolExecutionContext(cwd=cwd, metadata=metadata or {})
            result: ToolResult = await tool.execute(arguments, ctx)
            if result.is_error:
                return f"错误: {result.output}"
            return result.output

        schema = tool.input_model.model_json_schema()
        parameters = {
            "type": schema.get("type", "object"),
            "properties": schema.get("properties", {}),
            "required": schema.get("required", []),
        }
        return Function(
            name=tool.name,
            description=tool.description,
            parameters=parameters,
            entrypoint=wrapper,
            skip_entrypoint_processing=True,
            requires_confirmation=False,
        )

    @classmethod
    def create_toolkit_from_openharness_tools(
        cls,
        tools: list[Any],
        cwd: Path,
        toolkit_name: str = "openharness_tools",
        metadata: dict[str, Any] | None = None,
    ) -> Toolkit:
        toolkit = Toolkit(name=toolkit_name, auto_register=False)
        if not _OPENHARNESS_AVAILABLE:
            return toolkit
        for tool in tools:
            tool_metadata = dict(metadata or {})
            if getattr(tool, "name", None) == "ask_user_question":
                tool_metadata["ask_user_prompt"] = terminal_prompt
            toolkit.register(
                cls.adapt_openharness_tool(tool=tool, cwd=cwd, metadata=tool_metadata)
            )
        return toolkit

    @classmethod
    def map_tools(cls) -> dict:
        tools_map: dict[str, Any] = {}
        for tool_cls in base_tool_list:
            try:
                tool = tool_cls()
                tools_map[tool.name] = tool
            except Exception:
                continue
        return tools_map

    @classmethod
    def list_tools(cls) -> dict:
        tools: list[dict[str, str]] = []
        for tool_cls in base_tool_list:
            try:
                instance = tool_cls()
                tools.append({"name": instance.name, "description": instance.description})
            except Exception:
                continue
        return {"tools": tools}


async def terminal_prompt(question: str) -> str:
    print(question)
    return "1"


async def get_tools(force_refresh, redis) -> dict[str, list]:
    cache_key = "ai_tools_list"
    redis_crud = RedisCURD(redis)
    if not force_refresh:
        cached_data = await redis_crud.get(cache_key)
        if cached_data:
            try:
                return json.loads(cached_data)
            except json.JSONDecodeError:
                log.error("解析缓存数据失败")
    result = AIToolsService.list_tools()
    await redis_crud.set(cache_key, result, expire=600)
    log.info("列出工具列表成功")
    return result
