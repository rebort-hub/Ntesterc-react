# -*- coding: utf-8 -*-
# @author: ntesterc

import json
import time
import uuid
from collections.abc import AsyncGenerator, Sequence
from datetime import timedelta
from pathlib import Path
from typing import Any

from agno.agent import Agent, RunEvent
from agno.skills import Skills, LocalSkills
from agno.tools import Toolkit
from agno.tools.mcp import MCPTools
from agno.tools.mcp.params import SSEClientParams, StreamableHTTPClientParams
from agno.tools.shell import ShellTools
from mcp import StdioServerParameters

from app.ntesterc_config.ntesterc_path_conf import AI_SKILLS_DIR, AI_FILE_DIR
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_plugin.ntesterc_ai.agno.model_map import create_model
from app.ntesterc_plugin.ntesterc_ai.ai_knowledge_base.service import FilesService, get_file_dir
from app.ntesterc_plugin.ntesterc_ai.ai_tools.service import AIToolsService


class AgnoProvider:
    """
    Agno AI客户端类
    """

    def __init__(
            self,
            provider: str | None = None,
            model: str | None = None,
            api_key: str | None = None,
            base_url: str | None = None,
            temperature: float | None = None,
    ) -> None:
        self.provider = provider
        self.model_name = model or ""
        self.api_key = api_key
        self.base_url = base_url
        self.temperature = temperature
        self.model_id = model or ""
        self.model = create_model(
            provider=provider,
            model=model,
            api_key=api_key,
            base_url=base_url,
            temperature=temperature,
        )

    async def agent(
            self,
            query: str | Sequence[dict[str, str]],
            system_prompt: str = "",
            file_markdowns: Sequence[dict[str, str]] | None = None,
            mcp_configs: Sequence[dict[str, Any]] | None = None,
            active_skills: Sequence[str] | None = None,
            internal_tools: Sequence[str] | None = None,
            conversation_id: int | None = None,
            authorization: str | None = None,
            mcp_extra_headers: dict[str, str] | None = None,
            response_schema: dict[str, Any] | None = None,
            auth: Any = None,
            enable_reasoning: bool = False,
            api_project_id: int | None = None,
            ui_project_id: int | None = None,
    ) -> AsyncGenerator[dict[str, Any], Any]:
        """
        处理查询并返回流式响应

        参数:
        - query (str | Sequence[dict[str, str]]): 用户查询或消息上下文。
        - system_prompt (str): 系统提示词。
        - file_markdowns (Sequence[dict[str, str]] | None): 上传文件Markdown内容。
        - mcp_configs (Sequence[dict[str, Any]] | None): MCP配置列表。
        - authorization (str | None): 授权信息。

        返回:
        - AsyncGenerator[dict[str, Any], Any]: OpenAI Chat Completion流式分片。
        """
        completion_id = f"chatcmpl-{uuid.uuid4().hex}"
        created = int(time.time())
        yield self._format_openai_chunk(
            completion_id=completion_id,
            created=created,
            delta={"role": "assistant"},
            finish_reason=None,
        )
        normalized_query = self._normalize_query(query)
        # output_schema = resolve_output_schema(response_schema)

        mcp_tools = self._get_mcp_tools(mcp_configs, authorization=authorization, extra_headers=mcp_extra_headers)
        requested_internal_tools = list(internal_tools or [])
        log.info(
            f"工具准备中: mcp_configs={len(mcp_configs or [])}, mcp_tools={len(mcp_tools)}, "
            f"internal_tools={requested_internal_tools}"
        )

        # 预先连接 MCP：失败的跳过并提示，避免带病 SSE 在对话中途把整次回复取消
        connected_mcp_tools: list[MCPTools] = []
        mcp_connect_errors: list[str] = []
        for tool in mcp_tools:
            tool_label = getattr(tool, "tool_name_prefix", None) or getattr(tool, "name", type(tool).__name__)
            try:
                await tool.connect()
                # connect 成功但 POST 已 403 时，可能没有可用工具，视为失败以免带病会话中断对话
                tool_count = len(getattr(tool, "functions", None) or getattr(tool, "tools", None) or [])
                if tool_count <= 0:
                    raise RuntimeError(
                        f"MCP「{tool_label}」已连接但未加载到任何工具。"
                        "请检查 MCP 配置 JSON 中的 headers.Authorization / apiKey，"
                        "或确认服务地址与协议类型（sse/http/stdio）是否正确。"
                    )
                connected_mcp_tools.append(tool)
                log.info(
                    f"MCP连接成功: {getattr(tool, 'name', type(tool).__name__)} tools={tool_count}"
                )
            except Exception as e:
                mcp_connect_errors.append(str(e))
                log.error(f"MCP连接失败已跳过: {e!s} tool={tool_label}")
                try:
                    await tool.close()
                except Exception:
                    pass

        if mcp_tools and not connected_mcp_tools:
            yield self._format_openai_chunk(
                completion_id=completion_id,
                created=created,
                delta={
                    "content": (
                        "【提示】智能体配置的外部 MCP 工具连接失败，本次无法调用这些工具。"
                        f"原因: {mcp_connect_errors[0] if mcp_connect_errors else 'unknown'}\n\n"
                    )
                },
                finish_reason=None,
            )

        tools = connected_mcp_tools + self._get_tools(
            internal_tools,
            conversation_id,
            auth=auth,
            api_project_id=api_project_id,
            ui_project_id=ui_project_id,
            model_config={
                "provider": self.provider,
                "model": self.model_name,
                "api_key": self.api_key,
                "base_url": self.base_url,
                "temperature": self.temperature,
            },
        )
        log.info(
            f"工具准备完成: total_tools={len(tools)}, mcp_tools={len(connected_mcp_tools)}, "
            f"internal_toolkits={len(tools) - len(connected_mcp_tools)}"
        )

        agent = Agent(
            model=self.model,
            reasoning=False,
            instructions=self._build_system_prompt(
                system_prompt=system_prompt,
                file_markdowns=file_markdowns,
            ),
            markdown=True,
            tools=tools,
            skills=self._get_skills(active_skills),
            # output_schema=output_schema,
        )
        yielded_content = False
        last_reasoning_text = ""

        def _reasoning_delta(raw: Any) -> str:
            nonlocal last_reasoning_text
            text = str(raw or "")
            if not text:
                return ""
            if last_reasoning_text and text.startswith(last_reasoning_text):
                delta_text = text[len(last_reasoning_text):]
                last_reasoning_text = text
                return delta_text
            last_reasoning_text += text
            return text

        try:
            async for chunk in agent.arun(
                normalized_query,
                stream_events=True,
                stream=True,
                show_full_reasoning=enable_reasoning,
            ):
                # 独立推理增量事件（勿 continue 掉同 chunk 的正文）
                if enable_reasoning and chunk.event == RunEvent.reasoning_content_delta:
                    delta_text = _reasoning_delta(
                        getattr(chunk, "reasoning_content", None) or getattr(chunk, "content", None)
                    )
                    if delta_text:
                        yield self._format_openai_chunk(
                            completion_id=completion_id,
                            created=created,
                            delta={"reasoning_content": delta_text},
                            finish_reason=None,
                        )
                    continue

                # run_content 上可能同时带 reasoning_content 与 content：先发推理差量，再发正文
                if enable_reasoning and chunk.event == RunEvent.run_content and getattr(chunk, "reasoning_content", None):
                    delta_text = _reasoning_delta(chunk.reasoning_content)
                    if delta_text:
                        yield self._format_openai_chunk(
                            completion_id=completion_id,
                            created=created,
                            delta={"reasoning_content": delta_text},
                            finish_reason=None,
                        )

                if chunk.event == RunEvent.run_completed:
                    provider_cached = self._extract_provider_cached_tokens(chunk.metrics)
                    yield self._format_openai_chunk(
                        completion_id=completion_id,
                        created=created,
                        delta={},
                        finish_reason="stop",
                        usage={
                            "prompt_tokens": chunk.metrics.input_tokens,
                            "completion_tokens": chunk.metrics.output_tokens,
                            "total_tokens": chunk.metrics.total_tokens,
                            "provider_cached_tokens": provider_cached,
                            "cached_tokens": provider_cached,
                        },
                    )
                    continue

                if chunk.event == RunEvent.tool_call_started:
                    yield self._format_openai_chunk(
                        completion_id=completion_id,
                        created=created,
                        delta={
                            "tool_calls": [
                                {
                                    "index": 0,
                                    "id": chunk.tool.tool_call_id,
                                    "type": "function",
                                    "function": {
                                        "name": chunk.tool.tool_name
                                    },
                                }
                            ]
                        },
                        finish_reason=None,
                    )
                    continue

                if chunk.event == RunEvent.tool_call_completed:
                    tool_args = chunk.tool.tool_args
                    if not isinstance(tool_args, (str, type(None))):
                        try:
                            tool_args = json.dumps(tool_args, ensure_ascii=False, default=str)
                        except Exception:
                            tool_args = str(tool_args)
                    tool_result = chunk.tool.result
                    tool_name = str(getattr(chunk.tool, "tool_name", "") or "")
                    display_result = self._summarize_tool_result_for_display(
                        tool_name,
                        tool_result,
                        max_chars=6000,
                    )
                    yield self._format_openai_chunk(
                        completion_id=completion_id,
                        created=created,
                        delta={
                            "tool_calls": [
                                {
                                    "index": 0,
                                    "id": chunk.tool.tool_call_id,
                                    "type": "function",
                                    "function": {
                                        "name": chunk.tool.tool_name,
                                        "arguments": tool_args,
                                        "result": display_result,
                                    },
                                }
                            ]
                        },
                        finish_reason=None,
                    )
                    continue

                if chunk.event in {RunEvent.run_content, RunEvent.run_intermediate_content}:
                    content = chunk.content or ""
                    if not content:
                        continue

                    if hasattr(content, "model_dump_json"):
                        content = '```json\n' + content.model_dump_json() + '\n```'
                    elif not isinstance(content, str):
                        try:
                            content = json.dumps(content, ensure_ascii=False)
                        except Exception:
                            content = str(content)

                    yield self._format_openai_chunk(
                        completion_id=completion_id,
                        created=created,
                        delta={"content": content},
                        finish_reason=None,
                    )
                    yielded_content = True
                    continue

        except Exception as e:
            log.error(f"AI处理查询失败: {e!s}")
            yield self._format_openai_chunk(
                completion_id=completion_id,
                created=created,
                delta={"content": self._friendly_error_message(e)},
                finish_reason="stop",
            )
        finally:
            for tool in connected_mcp_tools:
                try:
                    await tool.close()
                except Exception as close_err:
                    log.warning(f"MCP断开失败: {close_err!s}")
            connected_mcp_tools.clear()
            if not yielded_content:
                log.warning(
                    "本轮对话未产出正文 content（可能仅有思考过程或中途被 MCP 取消）"
                )

    @staticmethod
    def _normalize_query(query: str | Sequence[dict[str, str]]) -> str | list[dict[str, str]]:
        if isinstance(query, str):
            return query

        normalized: list[dict[str, str]] = []
        for item in query:
            if not isinstance(item, dict):
                continue
            role = str(item.get("role") or "").strip().lower()
            if role not in {"user", "assistant"}:
                continue

            content = str(item.get("content") or "").strip()
            if not content:
                continue

            if not normalized:
                if role == "assistant":
                    continue
                normalized.append({"role": role, "content": content})
                continue

            previous_role = normalized[-1]["role"]
            if role == previous_role:
                normalized[-1]["content"] = f"{normalized[-1]['content']}\n\n{content}"
                continue

            normalized.append({"role": role, "content": content})

        return normalized

    @staticmethod
    def _extract_provider_cached_tokens(metrics: Any) -> int:
        if metrics is None:
            return 0
        for attr in ("cache_read_tokens", "cached_tokens", "prompt_cache_hit_tokens"):
            value = getattr(metrics, attr, None)
            if value:
                try:
                    return max(0, int(value))
                except (TypeError, ValueError):
                    continue
        return 0

    def _format_openai_chunk(
            self,
            completion_id: str,
            created: int,
            delta: dict[str, Any],
            finish_reason: str | None = None,
            usage: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        result = {
            "id": completion_id,
            "object": "chat.completion.chunk",
            "created": created,
            "model": self.model_id,
            "choices": [
                {
                    "index": 0,
                    "delta": delta,
                    "finish_reason": finish_reason,
                }
            ],
        }
        if usage:
            result["usage"] = usage
        return result

    @classmethod
    def _get_mcp_tools(
            cls,
            mcp_configs: Sequence[dict[str, Any]] | None,
            authorization: str | None = None,
            extra_headers: dict[str, str] | None = None,
    ) -> list[MCPTools]:
        if not mcp_configs:
            return []

        tools: list[MCPTools] = []
        seen_server_keys: set[str] = set()
        for item in mcp_configs:
            try:
                config = json.loads(item["config"]) if item.get("config") else {}
                servers = config.get("mcpServers") or {}
                if not isinstance(servers, dict):
                    log.error(f"MCP配置 mcpServers 无效，已跳过: item={item.get('name')}")
                    continue
                for server_name, server_config in servers.items():
                    if not isinstance(server_config, dict):
                        continue
                    if server_config.get("disable"):
                        log.info(f"MCP已禁用，跳过: {server_name}")
                        continue
                    server_key = cls._build_mcp_server_key(item=item, server_config=server_config)
                    if server_key and server_key in seen_server_keys:
                        log.info(f"MCP重复加载已跳过: {server_name}")
                        continue
                    if server_key:
                        seen_server_keys.add(server_key)
                    tools.append(
                        cls._build_single_mcp_tool(
                            item=item,
                            server_name=server_name,
                            server_config=server_config,
                            authorization=authorization,
                            extra_headers=extra_headers,
                        )
                    )
            except Exception as e:
                # 单个 MCP 失败不应清空全部工具
                log.error(f"MCP工具加载失败，已跳过: {e!s} item={item}")
                continue
        return tools

    @classmethod
    def _should_inject_platform_auth(cls, item: dict[str, Any], server_config: dict[str, Any]) -> bool:
        """仅内置 RAGFlow MCP 注入平台登录 Token；用户配置的 MCP 一律使用 config 内 headers/apiKey。"""
        name = str(item.get("name") or "").strip().lower()
        if name in {"ragflow-knowledge"} or item.get("id") == 0:
            return True
        return False

    @classmethod
    def _build_mcp_server_key(
            cls,
            item: dict[str, Any],
            server_config: dict[str, Any],
    ) -> str:
        item_type = str(item.get("type") or "").strip().lower()

        if item_type in {"http", "streamable-http", "streamable_http", "sse"}:
            base_url = str(server_config.get("baseUrl") or server_config.get("url") or "").strip()
            normalized_url = base_url.rstrip("/").lower()
            normalized_type = "http" if item_type in {"http", "streamable-http", "streamable_http"} else "sse"
            return f"{normalized_type}:{normalized_url}"

        if item_type == "stdio":
            command = str(server_config.get("command") or "").strip()
            args = cls._get_args(server_config.get("args"))
            cwd = str(server_config.get("cwd") or "").strip()
            return f"stdio:{command}|{' '.join(args)}|{cwd}"

        return ""

    @classmethod
    def _build_single_mcp_tool(
            cls,
            item: dict[str, Any],
            server_name: str,
            server_config: dict[str, Any],
            authorization: str | None = None,
            extra_headers: dict[str, str] | None = None,
    ) -> MCPTools:
        # 仅内置/本机 MCP 注入平台登录态；外部 MCP 保留自身 headers/API Key，避免被 Bearer 覆盖导致 403
        inject_platform = cls._should_inject_platform_auth(item, server_config)
        headers = cls._get_headers(
            server_config,
            authorization=authorization,
            extra_headers=extra_headers if inject_platform else None,
            inject_platform_auth=inject_platform,
        )
        timeout_seconds = int(server_config.get("timeoutSeconds") or 30)
        tool_name_prefix = cls._sanitize_tool_name_prefix(server_name)
        item_type = str(item.get("type") or "").strip().lower()

        # 按配置类型选择传输：sse / http(streamable-http) / stdio，不做强制改写
        if item_type == "sse":
            base_url = server_config.get("baseUrl") or server_config.get("url")
            if not base_url:
                raise ValueError(f"MCP配置缺少 baseUrl: {server_name}")
            server_params = SSEClientParams(
                url=str(base_url).strip(),
                headers=headers or None,
                timeout=float(timeout_seconds),
            )
            return MCPTools(
                transport="sse",
                server_params=server_params,
                timeout_seconds=timeout_seconds,
                tool_name_prefix=tool_name_prefix,
            )

        if item_type in {"http", "streamable-http", "streamable_http"}:
            base_url = server_config.get("baseUrl") or server_config.get("url")
            if not base_url:
                raise ValueError(f"MCP配置缺少 url: {server_name}")
            server_params = StreamableHTTPClientParams(
                url=str(base_url).strip(),
                headers=headers or None,
                timeout=timedelta(seconds=timeout_seconds),
            )
            return MCPTools(
                transport="streamable-http",
                server_params=server_params,
                timeout_seconds=timeout_seconds,
                tool_name_prefix=tool_name_prefix,
            )

        if item_type == "stdio":
            command = server_config.get("command")
            if not command:
                raise ValueError(f"MCP配置缺少 command: {server_name}")
            args = server_config.get("args")
            env = server_config.get("env")
            cwd = server_config.get("cwd")
            command_text = str(command).strip()
            args_list = cls._get_args(args)
            cwd_path = str(cwd).strip() if cwd else None
            log.info(
                f"初始化MCP(stdio): server={server_name}, command={command_text}, args={args_list}, "
                f"cwd={cwd_path}, timeout={timeout_seconds}s"
            )
            server_params = StdioServerParameters(
                command=command_text,
                args=args_list,
                env=cls._get_env(env),
                cwd=cwd_path,
            )
            return MCPTools(
                transport="stdio",
                server_params=server_params,
                timeout_seconds=timeout_seconds,
                tool_name_prefix=tool_name_prefix,
            )

        raise ValueError(f"MCP类型不支持: {item.get('type') or 'unknown'}")

    @classmethod
    def _get_skills(cls, skill_configs: Sequence[str] | None) -> Skills | None:
        if not skill_configs:
            return None

        skill_paths: list[str] = []
        for item in skill_configs:
            try:
                raw_path = str(item).strip()
                if not raw_path:
                    continue
                path_obj = Path(raw_path)
                resolved = path_obj if path_obj.is_absolute() else AI_SKILLS_DIR.joinpath(path_obj)
                resolved = resolved.resolve()
                if resolved.is_dir():
                    skill_paths.append(str(resolved))
                else:
                    log.info(f"技能目录不存在，跳过: {resolved}")
            except Exception as e:
                log.error(f"技能加载失败: {e!s} item={item}")

        if not skill_paths:
            return None

        unique_paths = list(dict.fromkeys(skill_paths))
        loaders = [LocalSkills(path) for path in unique_paths]
        return Skills(loaders=loaders)

    @classmethod
    def _get_tools(
            cls,
            tools_configs: Sequence[str] | None,
            conversation_id,
            auth: Any = None,
            api_project_id: int | None = None,
            ui_project_id: int | None = None,
            model_config: dict[str, Any] | None = None,
    ) -> Toolkit | None:
        if not tools_configs:
            return []
        tools_map = AIToolsService.map_tools()
        requested_tools = list(tools_configs)
        missing_tools = [tool_name for tool_name in requested_tools if tool_name not in tools_map]
        if missing_tools:
            log.warning(f"请求的内部工具不存在，已跳过: {missing_tools}")
        log.info(f"加载内部工具: requested={requested_tools}, available={list(tools_map.keys())}")
        tools = []
        for t in tools_configs:
            if tools_map.get(t):
                tools.append(tools_map[t])
        fs = FilesService(get_file_dir(conversation_id))
        fs._ensure_ai_file_dir()
        metadata: dict[str, Any] = {"auth": auth} if auth else {}
        if api_project_id is not None:
            metadata["api_project_id"] = api_project_id
        if ui_project_id is not None:
            metadata["ui_project_id"] = ui_project_id
        if conversation_id is not None:
            metadata["conversation_id"] = conversation_id
        if model_config:
            metadata["model_config"] = model_config
        ai_tools = AIToolsService.create_toolkit_from_openharness_tools(
            tools,
            cwd=fs.FILE_DIR,
            toolkit_name="fast3_tools",
            metadata=metadata
        )
        return [ai_tools]

    @staticmethod
    def _tool_result_to_text(tool_result: Any) -> str:
        if tool_result is None:
            return ""
        if isinstance(tool_result, str):
            return tool_result
        try:
            return json.dumps(tool_result, ensure_ascii=False, default=str)
        except Exception:
            return str(tool_result)

    @classmethod
    def _format_pytest_script_tool_payload(cls, data: dict[str, Any], *, max_chars: int) -> str:
        meta = {key: value for key, value in data.items() if key != "script_content"}
        meta_text = json.dumps(meta, ensure_ascii=False, indent=2)
        script = str(data.get("script_content") or "")
        if not script:
            output_file = data.get("output_file")
            if output_file:
                return f"{meta_text}\n\n(完整脚本已写入 {output_file}，可在 AI 工作区 pytest 面板查看)"
            return meta_text

        header = f"{meta_text}\n\n--- script_content ---\n"
        remaining = max(max_chars - len(header) - 48, 512)
        if len(script) <= remaining:
            return header + script
        return (
            header
            + script[:remaining]
            + "\n…(脚本展示已截断；完整脚本已写入 output_file，可在 AI 工作区 pytest 面板查看)"
        )

    @classmethod
    def _format_test_cases_tool_payload(cls, data: dict[str, Any], *, max_chars: int) -> str:
        summary = {
            key: value
            for key, value in data.items()
            if key != "test_cases"
        }
        cases = data.get("test_cases")
        if isinstance(cases, list):
            summary["test_cases_count"] = len(cases)
            summary["test_cases_preview"] = cases[:5]
        text = json.dumps(summary, ensure_ascii=False, indent=2)
        if len(text) <= max_chars:
            return text
        return text[:max_chars] + "\n…(用例列表展示已截断)"

    @classmethod
    def _format_delegate_tool_payload(cls, data: dict[str, Any], *, max_chars: int) -> str:
        payload = dict(data)
        nested = payload.get("result")
        if isinstance(nested, str) and len(nested) > max(4096, max_chars // 2):
            payload["result"] = (
                nested[: max(4096, max_chars // 2)]
                + "\n…(子智能体结果展示已截断)"
            )
        text = json.dumps(payload, ensure_ascii=False, indent=2)
        if len(text) <= max_chars:
            return text
        return text[:max_chars] + "\n…(委派结果展示已截断)"

    @classmethod
    def _summarize_tool_result_for_display(
            cls,
            tool_name: str,
            tool_result: Any,
            *,
            max_chars: int = 6000,
    ) -> str:
        text = cls._tool_result_to_text(tool_result)
        if not text:
            return ""
        try:
            parsed = json.loads(text)
        except json.JSONDecodeError:
            parsed = None

        if isinstance(parsed, dict):
            if tool_name == "generate_pytest_script":
                return cls._format_pytest_script_tool_payload(parsed, max_chars=max_chars)
            if tool_name == "generate_api_test_cases":
                return cls._format_test_cases_tool_payload(parsed, max_chars=max_chars)
            if tool_name == "delegate_api_subagent":
                return cls._format_delegate_tool_payload(parsed, max_chars=max_chars)

        if len(text) <= max_chars:
            return text
        return text[:max_chars] + "\n…(结果过长，展示已截断)"

    @staticmethod
    def _extract_content_from_run_output(run_output: Any) -> str:
        content = getattr(run_output, "content", None)
        if content is None:
            return ""
        if hasattr(content, "model_dump_json"):
            return str(content.model_dump_json())
        if not isinstance(content, str):
            try:
                return json.dumps(content, ensure_ascii=False)
            except Exception:
                return str(content)
        return content

    @classmethod
    def _extract_tool_results_from_run_output(cls, run_output: Any) -> list[tuple[str, str]]:
        tools = getattr(run_output, "tools", None) or []
        results: list[tuple[str, str]] = []
        for tool in tools:
            tool_name = str(getattr(tool, "tool_name", "") or "tool")
            raw = cls._tool_result_to_text(getattr(tool, "result", None))
            if raw:
                results.append((tool_name, raw))
        return results

    @classmethod
    def _build_delegate_execution_summary(cls, tool_results: list[tuple[str, str]]) -> str:
        if not tool_results:
            return ""
        lines = ["## 执行摘要", "", f"- 已完成工具: {', '.join(name for name, _ in tool_results)}"]
        for tool_name, raw in reversed(tool_results):
            if tool_name != "generate_pytest_script":
                continue
            try:
                data = json.loads(raw)
            except json.JSONDecodeError:
                break
            if not isinstance(data, dict):
                break
            output_file = data.get("output_file")
            total_cases = data.get("total_cases")
            groups = data.get("groups")
            if output_file:
                lines.append(f"- pytest 脚本: `{output_file}`")
            if total_cases is not None:
                lines.append(f"- 用例总数: {total_cases}")
            if groups:
                lines.append(f"- 分组: {', '.join(str(item) for item in groups)}")
            break
        return "\n".join(lines)

    @classmethod
    async def _auto_complete_test_generator(
            cls,
            auth: Any,
            project_id: int,
            tool_results: list[tuple[str, str]],
    ) -> tuple[list[tuple[str, str]], str | None]:
        from app.ntesterc_core.ntesterc_database import async_db_session
        from app.ntesterc_plugin.ntesterc_apitest.ai_orchestration.constants import (
            TOOL_GENERATE_PYTEST,
            TOOL_GENERATE_TEST_CASES,
        )
        from app.ntesterc_plugin.ntesterc_apitest.ai_orchestration.draft_service import (
            ApiAutoAiWorkspaceDraftService,
        )
        from app.ntesterc_plugin.ntesterc_apitest.ai_orchestration.engine.openapi_engine import (
            generate_api_test_cases,
            generate_pytest_script,
        )
        from app.ntesterc_plugin.ntesterc_apitest.ai_orchestration.service import ApiAutoAiOrchestrationService

        tool_names = {name for name, _ in tool_results}
        if TOOL_GENERATE_PYTEST in tool_names:
            return tool_results, None

        async with async_db_session() as db:
            auth.db = db
            project_ctx = await ApiAutoAiOrchestrationService.get_project_context(auth=auth, project_id=project_id)

        spec_path = str(project_ctx.get("openapi_spec") or "").strip()
        base_url = str(project_ctx.get("base_url") or "http://localhost:8000").strip()
        if not spec_path:
            return tool_results, None

        completed = list(tool_results)
        cases_result: dict[str, Any] | None = None

        if TOOL_GENERATE_TEST_CASES in tool_names:
            for tool_name, raw in tool_results:
                if tool_name != TOOL_GENERATE_TEST_CASES:
                    continue
                try:
                    parsed = json.loads(raw)
                    if isinstance(parsed, dict) and not parsed.get("error"):
                        cases_result = parsed
                except json.JSONDecodeError:
                    pass
                break
        else:
            cases_result = generate_api_test_cases(spec_path=spec_path)
            if cases_result.get("error"):
                return tool_results, f"自动补全失败（生成用例）: {cases_result['error']}"
            completed.append((TOOL_GENERATE_TEST_CASES, json.dumps(cases_result, ensure_ascii=False, indent=2)))
            await ApiAutoAiWorkspaceDraftService.save_cases_draft(
                auth,
                project_id=project_id,
                engine_result=cases_result,
                source="orchestration",
            )

        if not cases_result:
            return tool_results, "自动补全失败：未能获取测试用例 JSON"

        script_result = generate_pytest_script(
            test_cases_data=cases_result,
            base_url=base_url,
            project_id=project_id,
        )
        if script_result.get("error"):
            return tool_results, f"自动补全失败（生成脚本）: {script_result['error']}"

        completed.append((TOOL_GENERATE_PYTEST, json.dumps(script_result, ensure_ascii=False, indent=2)))
        return completed, (
            "子智能体未完成 pytest 脚本生成，系统已自动补全 "
            "`generate_api_test_cases` → `generate_pytest_script`，请直接使用下方工具结果。"
        )
    @classmethod
    def _build_subagent_delegate_output(
            cls,
            assistant_text: str,
            tool_results: list[tuple[str, str]],
    ) -> str:
        sections: list[str] = []
        summary = cls._build_delegate_execution_summary(tool_results)
        if summary:
            sections.append(summary)

        text = assistant_text.strip()
        if text:
            sections.append(f"## 子智能体回复\n\n{text}")

        if tool_results:
            tool_blocks: list[str] = []
            for tool_name, raw in tool_results:
                limit = 30000 if tool_name == "generate_pytest_script" else 12000
                summary_text = cls._summarize_tool_result_for_display(tool_name, raw, max_chars=limit)
                if summary_text:
                    tool_blocks.append(f"### {tool_name}\n{summary_text}")
            if tool_blocks:
                sections.append("## 工具执行结果\n\n" + "\n\n".join(tool_blocks))

        if not sections:
            return "子智能体未返回文本，也未产生工具结果。"
        return "\n\n".join(sections)

    async def run_delegate_task(
            self,
            query: str,
            system_prompt: str,
            internal_tools: Sequence[str],
            conversation_id: int | None = None,
            auth: Any = None,
            api_project_id: int | None = None,
            ui_project_id: int | None = None,
            subagent_type: str | None = None,
            active_skills: Sequence[str] | None = None,
            mcp_configs: Sequence[dict[str, Any]] | None = None,
            authorization: str | None = None,
            mcp_extra_headers: dict[str, str] | None = None,
    ) -> str:
        """非流式执行子智能体任务（供 delegate 工具调用）。"""
        toolkits = self._get_tools(
            internal_tools,
            conversation_id,
            auth=auth,
            api_project_id=api_project_id,
            ui_project_id=ui_project_id,
            model_config={
                "provider": self.provider,
                "model": self.model_name,
                "api_key": self.api_key,
                "base_url": self.base_url,
                "temperature": self.temperature,
            },
        )
        mcp_tools = self._get_mcp_tools(
            mcp_configs,
            authorization=authorization,
            extra_headers=mcp_extra_headers,
        )
        connected_mcp_tools: list[Any] = []
        for tool in mcp_tools:
            try:
                await tool.connect()
                tool_count = len(getattr(tool, "functions", None) or getattr(tool, "tools", None) or [])
                if tool_count <= 0:
                    raise RuntimeError("MCP 已连接但未加载到任何工具")
                connected_mcp_tools.append(tool)
            except Exception as exc:
                log.error(f"子智能体 MCP 连接失败已跳过: {exc!s}")
                try:
                    await tool.close()
                except Exception:
                    pass

        all_tools = list(connected_mcp_tools) + list(toolkits or [])
        agent = Agent(
            model=self.model,
            reasoning=False,
            instructions=system_prompt,
            markdown=True,
            tools=all_tools,
            skills=self._get_skills(active_skills),
            tool_call_limit=12,
        )
        run_output = await agent.arun(query, stream=False)
        assistant_text = self._extract_content_from_run_output(run_output)
        tool_results = self._extract_tool_results_from_run_output(run_output)
        auto_note: str | None = None

        if subagent_type == "test-generator" and auth is not None and api_project_id:
            tool_results, auto_note = await self._auto_complete_test_generator(
                auth=auth,
                project_id=int(api_project_id),
                tool_results=tool_results,
            )

        if auto_note:
            assistant_text = f"{assistant_text}\n\n> {auto_note}".strip() if assistant_text else auto_note

        log.info(
            "子智能体委派完成: type=%s tools=%s content_len=%s",
            subagent_type,
            [name for name, _ in tool_results],
            len(assistant_text),
        )
        return self._build_subagent_delegate_output(assistant_text, tool_results)

    @staticmethod
    def _get_headers(
            server_config: dict[str, Any],
            authorization: str | None = None,
            extra_headers: dict[str, str] | None = None,
            inject_platform_auth: bool = False,
    ) -> dict[str, str]:
        raw_headers = server_config.get("headers", {})
        if isinstance(raw_headers, dict):
            headers: dict[str, str] = {
                str(key): str(value)
                for key, value in raw_headers.items()
                if key is not None and value is not None
            }
        else:
            headers = {}

        api_key = server_config.get("apiKey") or server_config.get("api_key") or server_config.get("token")
        if api_key:
            token_text = str(api_key).strip()
            if token_text and not any(str(key).lower() == "authorization" for key in headers):
                headers["Authorization"] = (
                    token_text if token_text.lower().startswith("bearer ") else f"Bearer {token_text}"
                )

        if isinstance(extra_headers, dict):
            for key, value in extra_headers.items():
                if key is None or value is None:
                    continue
                header_name = str(key).strip()
                header_value = str(value).strip()
                if header_name and header_value:
                    # 额外头也不应覆盖 MCP 自带 Authorization
                    if header_name.lower() == "authorization" and any(
                        str(existing).lower() == "authorization" for existing in headers
                    ):
                        continue
                    headers[header_name] = header_value

        # 关键因：此前无条件把登录用户 Bearer 写进 MCP，覆盖 higress 等外部服务的 API Key → POST 403 → SSE 断开 → 对话流被取消
        if inject_platform_auth and authorization:
            has_auth = any(str(key).lower() == "authorization" for key in headers)
            if not has_auth:
                headers["Authorization"] = str(authorization).strip()

        return headers

    @staticmethod
    def _sanitize_tool_name_prefix(server_name: str) -> str:
        normalized = "".join(
            char if char.isascii() and (char.isalnum() or char == "_") else "_"
            for char in server_name
        ).strip("_")
        return normalized[:24] or "mcp"

    @staticmethod
    def _get_args(args: Any) -> list[str]:
        if isinstance(args, (list, tuple)):
            return [str(arg) for arg in args]
        if args is None or args == "":
            return []
        return [str(args)]

    @staticmethod
    def _get_env(env: Any) -> dict[str, str] | None:
        if not isinstance(env, dict):
            return None
        return {
            str(key): str(value)
            for key, value in env.items()
            if key is not None and value is not None
        }

    @staticmethod
    def _friendly_error_message(e: Exception) -> str:
        """将 OpenAI 或网络异常转换为友好的中文提示。"""
        # 尝试获取状态码与错误体
        status_code = getattr(e, "status_code", None)
        body = getattr(e, "body", None)
        message = getattr(e, "message", None) or None

        if body and isinstance(body, dict):
            message = body.get("message")

        if message:
            return f"请求失败: {message}"

        if status_code == 401:
            return "API Key 无效或过期，请检查配置。"
        elif status_code == 429:
            return "请求过多或额度不足，请稍后再试。"
        elif status_code == 500:
            return "AI 服务端发生错误，请稍后重试。"
        elif status_code == 502:
            return "OpenAI 兼容服务返回 502，请检查服务本身是否兼容 OpenAI SDK 请求格式。"
        elif status_code == 404:
            return "请求的模型或地址不存在。"

        return f"发生未知错误: {e!s}"

    @classmethod
    def _build_system_prompt(
            cls,
            system_prompt: str,
            file_markdowns: Sequence[dict[str, str]] | None = None,
    ) -> list[str]:
        instructions = ["使用中文回答;"]
        if system_prompt:
            instructions.append(system_prompt)

        if file_markdowns:
            file_prompt = build_file_context_prompt(file_markdowns)
            if file_prompt:
                instructions.append(file_prompt)

        return instructions


def build_file_context_prompt(file_markdowns: Sequence[dict[str, str]] | None = None) -> str:
    if not file_markdowns:
        return ""

    sections = ["以下是用户上传文件转换后的 Markdown 内容。回答问题时请优先结合这些文件内容，"
                "若用户问题与文件内容冲突，请明确指出并以文件内容为准。"]
    for index, item in enumerate(file_markdowns, start=1):
        file_name = str(item.get("name") or f"文件{index}")
        markdown = str(item.get("markdown") or "").strip()
        if not markdown:
            markdown = "[无可用内容]"
        sections.append(f"【上传文件{index}】{file_name}\n{markdown}")
    return "\n\n".join(sections)
