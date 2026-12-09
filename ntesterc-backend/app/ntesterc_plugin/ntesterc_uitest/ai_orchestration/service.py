# @author: ntesterc

"""AI 编排服务层。"""

from __future__ import annotations

import json
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_plugin.ntesterc_ai.ai_agent.crud import AiAgentCRUD
from app.ntesterc_plugin.ntesterc_ai.ai_agent.schema import AiAgentOutSchema, AiAgentPersistSchema, AiAgentUpdateSchema
from app.ntesterc_plugin.ntesterc_ai.ai_chat.service import AiChatService

from ..case.crud import UiCaseCRUD
from ..element.crud import UiElementCRUD
from ..project.crud import UiProjectCRUD
from .constants import (
    DEFAULT_ACTIVE_SKILLS,
    QUICK_PROMPTS,
    SUBAGENT_DEFAULT_MCP_NAMES,
    SUBAGENT_TOOL_MAP,
    SUBAGENT_TYPES,
    SUBAGENT_UI_GENERATOR,
    SUBAGENT_UI_HEALER,
    SUBAGENT_UI_PLANNER,
    SUPERVISOR_AGENT_NAME,
    SUPERVISOR_INTERNAL_TOOLS,
)
from .mcp_resolver import UiAutoAiMcpResolver
from .prompt_rule.service import UiAutoAiPromptRuleService
from .prompts import SUBAGENT_DESCRIPTIONS, SUBAGENT_PROMPTS, SUPERVISOR_PROMPT

SUPERVISOR_AGENT_CONFIG: dict[str, Any] = {
    "mcp": {
        "activeSkills": list(DEFAULT_ACTIVE_SKILLS),
        "externalTools": [],
        "internalTools": list(SUPERVISOR_INTERNAL_TOOLS),
        "knowledge": [],
    },
    "welcome": (
        "🎭 **欢迎使用 UI Ntesterc智能测试编排！**\n\n"
        "我是 UI 自动化平台的主编排智能体，可协调 4 个专业子智能体：\n\n"
        "🔍 **页面探索** — 主动分析页面结构，输出测试计划\n"
        "📝 **脚本生成** — Playwright spec 或编排用例 flow_data\n"
        "🔧 **失败修复** — 诊断选择器与断言问题\n"
        "⚡ **执行验证** — 试运行与结果汇总\n\n"
        "浏览器自动化优先使用平台 **MCP 服务**（AI 资源配置 → MCP 服务）中已配置的 MCP；"
        "同时内置 **playwright-skill** 作为脚本执行补充。\n\n"
        "**快捷操作：** 使用下方快捷提示，或直接描述你的 UI 测试需求。"
    ),
    "enableSearch": False,
    "enableUpload": True,
    "enableVoice": False,
    "uiTestOrchestration": True,
}


class UiAutoAiOrchestrationService:
    """UI 自动化 AI 编排服务。"""

    @classmethod
    def _parse_agent_config(cls, raw: str | None) -> dict[str, Any]:
        if not raw:
            return {}
        try:
            parsed = json.loads(str(raw))
            return parsed if isinstance(parsed, dict) else {}
        except Exception:
            return {}

    @classmethod
    def _dump_agent_config(cls, config: dict[str, Any]) -> str:
        return json.dumps(config, ensure_ascii=False)

    @classmethod
    async def _find_agent_by_name(cls, auth: AuthSchema, name: str) -> dict[str, Any] | None:
        rows = await AiAgentCRUD(auth).list_ai_agent_crud(
            search={"name": ("eq", name), "publish_status": ("eq", "published")},
            order_by=[{"id": "desc"}],
        )
        for row in rows:
            return AiAgentOutSchema.model_validate(row).model_dump()
        rows = await AiAgentCRUD(auth).list_ai_agent_crud(
            search={"name": ("eq", name)},
            order_by=[{"id": "desc"}],
        )
        if rows:
            return AiAgentOutSchema.model_validate(rows[0]).model_dump()
        return None

    @classmethod
    async def _sync_supervisor_mcp_bindings(cls, auth: AuthSchema, agent: dict[str, Any]) -> dict[str, Any]:
        """将主编排智能体的 externalTools 与平台 MCP 模块对齐（不覆盖管理员已配置的非空列表）。"""
        agent_id = agent.get("id")
        if not agent_id:
            return agent

        config = cls._parse_agent_config(agent.get("config"))
        mcp_block = config.setdefault("mcp", {})
        current_names = AiChatService._deduplicate_str_list(mcp_block.get("externalTools"))
        current_internal = AiChatService._deduplicate_str_list(mcp_block.get("internalTools"))

        needs_update = False
        if not current_names:
            resolved_names = await UiAutoAiMcpResolver.resolve_external_tool_names(auth, [])
            if resolved_names:
                mcp_block["externalTools"] = resolved_names
                needs_update = True
        expected_internal = AiChatService._deduplicate_str_list(SUPERVISOR_INTERNAL_TOOLS)
        if set(expected_internal) - set(current_internal):
            mcp_block["internalTools"] = expected_internal
            needs_update = True
        if needs_update:
            config["mcp"] = mcp_block
            await AiAgentCRUD(auth).update_ai_agent_crud(
                id=int(agent_id),
                data=AiAgentUpdateSchema(
                    status=str(agent.get("status") or "0"),
                    name=str(agent.get("name") or SUPERVISOR_AGENT_NAME),
                    description=str(agent.get("description") or ""),
                    type=str(agent.get("type") or "0"),
                    config=cls._dump_agent_config(config),
                    prompt_template=str(agent.get("prompt_template") or SUPERVISOR_PROMPT),
                    model=str(agent.get("model") or "{}"),
                    cover=str(agent.get("cover") or ""),
                    order_no=int(agent.get("order_no") or 0),
                ),
            )
            agent = await cls._find_agent_by_name(auth, SUPERVISOR_AGENT_NAME) or agent
            log.info("UI 编排智能体配置已同步: external=%s internal=%s", mcp_block.get("externalTools"), mcp_block.get("internalTools"))
        return agent

    @classmethod
    async def ensure_supervisor_agent(cls, auth: AuthSchema) -> dict[str, Any] | None:
        """确保 UI 主编排智能体存在，并同步平台 MCP 绑定。"""
        existing = await cls._find_agent_by_name(auth, SUPERVISOR_AGENT_NAME)
        if existing:
            return await cls._sync_supervisor_mcp_bindings(auth, existing)

        initial_config = json.loads(json.dumps(SUPERVISOR_AGENT_CONFIG))
        external_names = await UiAutoAiMcpResolver.resolve_external_tool_names(auth, [])
        initial_config["mcp"]["externalTools"] = external_names

        payload = AiAgentPersistSchema(
            status="0",
            name=SUPERVISOR_AGENT_NAME,
            description=(
                "企业级 UI 智能测试编排平台，支持页面探索、Playwright 脚本生成、"
                "失败修复与用例入库。MCP 与 playwright-skill 双通道浏览器自动化。"
            ),
            type="0",
            config=cls._dump_agent_config(initial_config),
            prompt_template=SUPERVISOR_PROMPT,
            model="{}",
            cover='{"icon":"browser","color":"#8B5CF6"}',
            order_no=2,
            visibility_scope="public",
            publish_status="published",
            version_no=1,
            total_usage=0,
            score=0,
        )
        row = await AiAgentCRUD(auth).create_ai_agent_crud(data=payload)
        if not row:
            return None
        return AiAgentOutSchema.model_validate(row).model_dump()

    @classmethod
    async def get_project_context(cls, auth: AuthSchema, project_id: int) -> dict[str, Any]:
        project = await UiProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

        cases = await UiCaseCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id), "is_recycled": ("eq", False)},
            order_by=[{"id": "desc"}],
        )
        elements = await UiElementCRUD(auth).list(
            search={"project_id": ("eq", project_id)},
            order_by=[{"id": "desc"}],
        )

        base_url = str(getattr(project, "base_url", None) or "").strip()
        local_path = str(getattr(project, "local_path", None) or "").strip()
        browser_type = "chromium"
        if not base_url:
            for case in cases:
                if getattr(case, "base_url", None):
                    base_url = str(case.base_url).strip()
                    browser_type = str(getattr(case, "browser_type", None) or "chromium")
                    break

        active_cases = sum(1 for c in cases if str(getattr(c, "case_status", "")) == "active")
        draft_cases = sum(1 for c in cases if str(getattr(c, "case_status", "")) == "draft")
        try:
            from ..test_data.service import UiTestDataService

            datasets = await UiTestDataService.list_datasets(auth, project_id=project_id)
            params = await UiTestDataService.list_params(auth, project_id=project_id)
            dataset_count = int(datasets.get("total") or 0)
            param_count = int(params.get("total") or 0)
            project_variables = await UiTestDataService.resolve_project_variables(auth, project_id)
        except Exception:
            dataset_count = 0
            param_count = 0
            project_variables = {}
        catalog = await UiAutoAiPromptRuleService.build_catalog(auth)
        template_vars = dict(catalog.get("variable_schema") or {})
        if base_url:
            template_vars["BASE_URL"] = base_url

        return {
            "project_id": project_id,
            "name": project.name,
            "code": project.code,
            "description": getattr(project, "description", "") or "",
            "base_url": base_url,
            "local_path": local_path,
            "browser_type": browser_type,
            "case_count": len(cases),
            "active_case_count": active_cases,
            "draft_case_count": draft_cases,
            "element_count": len(elements),
            "dataset_count": dataset_count,
            "param_count": param_count,
            "project_variables": project_variables,
            "template_variables": template_vars,
        }

    @classmethod
    def build_project_context_message(cls, context: dict[str, Any]) -> str:
        lines = [
            "<project_context>",
            f"- project_id: {context.get('project_id')}",
            f"- name: {context.get('name')}",
            f"- code: {context.get('code')}",
        ]
        if context.get("description"):
            lines.append(f"- description: {context['description']}")
        if context.get("base_url"):
            lines.append(f"- base_url: {context['base_url']}")
        if context.get("local_path"):
            lines.append(f"- local_path: {context['local_path']}")
        if context.get("browser_type"):
            lines.append(f"- browser_type: {context['browser_type']}")
        lines.append(f"- case_count: {context.get('case_count', 0)}")
        lines.append(f"- active_case_count: {context.get('active_case_count', 0)}")
        lines.append(f"- element_count: {context.get('element_count', 0)}")
        lines.append("</project_context>")
        return "\n".join(lines)

    @classmethod
    async def resolve_subagent_external_tools(cls, auth: AuthSchema, subagent_type: str) -> list[str]:
        preferred = SUBAGENT_DEFAULT_MCP_NAMES.get(subagent_type) or []
        return await UiAutoAiMcpResolver.resolve_external_tool_names(auth, preferred)

    @classmethod
    async def get_subagent_config(cls, auth: AuthSchema, subagent_type: str) -> dict[str, Any]:
        if subagent_type not in SUBAGENT_TYPES:
            raise CustomException(msg=f"未知子智能体类型: {subagent_type}")
        external_tools = await cls.resolve_subagent_external_tools(auth, subagent_type)
        return {
            "subagent_type": subagent_type,
            "description": SUBAGENT_DESCRIPTIONS[subagent_type],
            "system_prompt": SUBAGENT_PROMPTS[subagent_type],
            "internal_tools": list(SUBAGENT_TOOL_MAP[subagent_type]),
            "external_tools": external_tools,
            "active_skills": list(DEFAULT_ACTIVE_SKILLS)
            if subagent_type in (SUBAGENT_UI_PLANNER, SUBAGENT_UI_GENERATOR, SUBAGENT_UI_HEALER)
            else [],
        }

    @classmethod
    async def get_bootstrap_service(cls, auth: AuthSchema, project_id: int | None = None) -> dict[str, Any]:
        agent = await cls.ensure_supervisor_agent(auth)
        agent_config = cls._parse_agent_config(agent.get("config") if agent else None)
        mcp_block = agent_config.get("mcp") if isinstance(agent_config.get("mcp"), dict) else {}
        external_tool_names = AiChatService._deduplicate_str_list(mcp_block.get("externalTools"))
        mcp_status = await UiAutoAiMcpResolver.build_mcp_status(auth, external_tool_names)
        welcome = str(agent_config.get("welcome") or SUPERVISOR_AGENT_CONFIG["welcome"])

        project_context = None
        prompt_templates = await UiAutoAiPromptRuleService.build_catalog(auth)
        if project_id:
            project_context = await cls.get_project_context(auth, project_id)

        subagents = []
        for st in SUBAGENT_TYPES:
            sub_cfg = await cls.get_subagent_config(auth, st)
            subagents.append(
                {
                    "type": st,
                    "description": SUBAGENT_DESCRIPTIONS[st],
                    "tools": SUBAGENT_TOOL_MAP[st],
                    "external_tools": sub_cfg.get("external_tools") or [],
                }
            )

        return {
            "supervisor_agent_name": SUPERVISOR_AGENT_NAME,
            "supervisor_agent_id": agent.get("id") if agent else None,
            "supervisor_prompt": SUPERVISOR_PROMPT,
            "supervisor_tools": SUPERVISOR_INTERNAL_TOOLS,
            "external_tools": external_tool_names,
            "mcp_status": mcp_status,
            "prompt_templates": prompt_templates,
            "welcome": welcome,
            "quick_prompts": QUICK_PROMPTS,
            "subagents": subagents,
            "project_context": project_context,
        }

    @classmethod
    async def get_mcp_servers_service(cls, auth: AuthSchema) -> dict[str, Any]:
        agent = await cls.ensure_supervisor_agent(auth)
        agent_config = cls._parse_agent_config(agent.get("config") if agent else None)
        mcp_block = agent_config.get("mcp") if isinstance(agent_config.get("mcp"), dict) else {}
        external_tool_names = AiChatService._deduplicate_str_list(mcp_block.get("externalTools"))
        return await UiAutoAiMcpResolver.build_mcp_status(auth, external_tool_names)
