# @author: ntesterc

"""AI 编排服务层"""

from __future__ import annotations

import json
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_plugin.ntesterc_ai.ai_agent.crud import AiAgentCRUD
from app.ntesterc_plugin.ntesterc_ai.ai_agent.schema import AiAgentOutSchema

from ..environment.crud import ApiAutoEnvironmentCRUD
from ..project.crud import ApiAutoProjectCRUD
from ..project.service import ApiAutoProjectService
from ..run_log.crud import ApiAutoRunLogCRUD
from ..run_log.schema import ApiAutoRunLogQueryParam
from .constants import (
    QUICK_PROMPTS,
    SUBAGENT_TOOL_MAP,
    SUBAGENT_TYPES,
    SUPERVISOR_AGENT_NAME,
    SUPERVISOR_INTERNAL_TOOLS,
)
from .prompts import SUBAGENT_DESCRIPTIONS, SUBAGENT_PROMPTS, SUPERVISOR_PROMPT

SUPERVISOR_AGENT_CONFIG: dict[str, Any] = {
    "mcp": {
        "activeSkills": [],
        "externalTools": [],
        "internalTools": list(SUPERVISOR_INTERNAL_TOOLS),
        "knowledge": [],
    },
    "welcome": (
        "🧪 **欢迎使用 API Ntesterc智能测试编排！**\n\n"
        "我是 API Ntesterc平台的主编排智能体，可以协调 4 个专业子智能体完成完整测试流程：\n\n"
        "🔍 **代码分析** — 变更影响 & 回归推荐\n"
        "📝 **用例生成** — 从 OpenAPI 自动生成测试\n"
        "⚡ **测试执行** — 冒烟/回归/契约/单接口调试\n"
        "📊 **报告生成** — 结构化测试报告\n\n"
        "📌 **工作台同步**：生成的结构化用例会出现在「AI 生成用例」面板；pytest 脚本与报告写入项目测试目录，可在 pytest 子 tab 直接查看。\n\n"
        "**快捷操作：** 使用下方快捷提示按钮，或直接描述你的测试需求。"
    ),
    "enableSearch": False,
    "enableUpload": True,
    "enableVoice": False,
    "apiTestOrchestration": True,
}


class ApiAutoAiOrchestrationService:
    """接口自动化 AI 编排服务。"""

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
    async def ensure_supervisor_agent(cls, auth: AuthSchema) -> dict[str, Any] | None:
        """确保主编排智能体存在（兼容已初始化数据库）。"""
        existing = await cls._find_agent_by_name(auth, SUPERVISOR_AGENT_NAME)
        if existing:
            return existing

        from app.ntesterc_plugin.ntesterc_ai.ai_agent.crud import AiAgentCRUD
        from app.ntesterc_plugin.ntesterc_ai.ai_agent.schema import AiAgentPersistSchema

        payload = AiAgentPersistSchema(
            status="0",
            name=SUPERVISOR_AGENT_NAME,
            description=(
                "企业级 API 智能测试编排平台，支持代码变更分析、测试用例生成、"
                "pytest 执行、契约测试和报告生成。"
            ),
            type="0",
            config=json.dumps(SUPERVISOR_AGENT_CONFIG, ensure_ascii=False),
            prompt_template=SUPERVISOR_PROMPT,
            model="{}",
            cover='{"icon":"flask","color":"#3B82F6"}',
            order_no=1,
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
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

        env_rows = await ApiAutoEnvironmentCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"is_current": "desc"}, {"sort_order": "asc"}],
        )
        current_env = next((e for e in env_rows if getattr(e, "is_current", False)), env_rows[0] if env_rows else None)

        gc = await ApiAutoProjectService._get_or_create_global_config(auth, project_id)
        settings: dict[str, Any] = {}
        openapi_spec = ""
        repo_path = ""
        local_project_path = ""
        if gc and isinstance(gc.settings, dict):
            settings = gc.settings
            openapi_spec = str(settings.get("openapi_spec") or settings.get("swagger_url") or "")
            repo_path = str(
                settings.get("repo_path")
                or settings.get("repo_url")
                or settings.get("code_path")
                or ""
            )
            local_project_path = str(
                settings.get("local_project_path")
                or settings.get("local_path")
                or repo_path
                or ""
            )

        base_url = str(getattr(current_env, "base_url", "") or "") if current_env else ""

        return {
            "project_id": project_id,
            "name": project.name,
            "code": project.code,
            "description": getattr(project, "description", "") or "",
            "base_url": base_url,
            "environment": {
                "id": getattr(current_env, "id", None),
                "name": getattr(current_env, "name", ""),
                "code": getattr(current_env, "code", ""),
                "base_url": base_url,
            } if current_env else None,
            "openapi_spec": openapi_spec,
            "repo_path": repo_path,
            "local_project_path": local_project_path,
            "settings": settings,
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
        if context.get("openapi_spec"):
            lines.append(f"- openapi_spec: {context['openapi_spec']}")
        if context.get("base_url"):
            lines.append(f"- base_url: {context['base_url']}")
        if context.get("repo_path"):
            lines.append(f"- repo_path: {context['repo_path']}")
        if context.get("local_project_path"):
            lines.append(f"- local_project_path: {context['local_project_path']}")
        lines.append("</project_context>")
        return "\n".join(lines)

    @classmethod
    async def get_test_results(
        cls,
        auth: AuthSchema,
        project_id: int,
        run_id: str = "",
        limit: int = 20,
    ) -> dict[str, Any]:
        if run_id:
            try:
                log_id = int(run_id)
            except ValueError:
                return {"error": f"Invalid run_id: {run_id}"}
            row = await ApiAutoRunLogCRUD(auth).get_obj_by_id_crud(id=log_id)
            if not row or int(row.project_id) != project_id:
                return {"error": f"Run {run_id} not found"}
            return {
                "run": {
                    "id": row.id,
                    "project_id": row.project_id,
                    "run_type": row.run_type,
                    "target_name": row.target_name,
                    "run_status": row.run_status,
                    "duration_ms": row.duration_ms,
                    "error_message": row.error_message,
                    "created_time": str(row.created_time) if row.created_time else None,
                }
            }

        search = ApiAutoRunLogQueryParam.build_search(project_id=project_id)
        rows = await ApiAutoRunLogCRUD(auth).get_obj_list_crud(
            search=search,
            order_by=[{"id": "desc"}],
            limit=max(1, min(limit, 100)),
        )
        return {
            "runs": [
                {
                    "id": r.id,
                    "run_type": r.run_type,
                    "target_name": r.target_name,
                    "run_status": r.run_status,
                    "duration_ms": r.duration_ms,
                    "created_time": str(r.created_time) if r.created_time else None,
                }
                for r in rows
            ]
        }

    @classmethod
    def get_subagent_config(cls, subagent_type: str) -> dict[str, Any]:
        if subagent_type not in SUBAGENT_TYPES:
            raise CustomException(msg=f"未知子智能体类型: {subagent_type}")
        return {
            "subagent_type": subagent_type,
            "description": SUBAGENT_DESCRIPTIONS[subagent_type],
            "system_prompt": SUBAGENT_PROMPTS[subagent_type],
            "internal_tools": list(SUBAGENT_TOOL_MAP[subagent_type]),
        }

    @classmethod
    async def get_bootstrap_service(cls, auth: AuthSchema, project_id: int | None = None) -> dict[str, Any]:
        agent = await cls.ensure_supervisor_agent(auth)
        agent_config = cls._parse_agent_config(agent.get("config") if agent else None)
        welcome = str(agent_config.get("welcome") or "欢迎使用 API 智能测试编排。")

        project_context = None
        if project_id:
            project_context = await cls.get_project_context(auth, project_id)

        subagents = [
            {
                "type": st,
                "description": SUBAGENT_DESCRIPTIONS[st],
                "tools": SUBAGENT_TOOL_MAP[st],
            }
            for st in SUBAGENT_TYPES
        ]

        return {
            "supervisor_agent_name": SUPERVISOR_AGENT_NAME,
            "supervisor_agent_id": agent.get("id") if agent else None,
            "supervisor_prompt": SUPERVISOR_PROMPT,
            "supervisor_tools": SUPERVISOR_INTERNAL_TOOLS,
            "welcome": welcome,
            "quick_prompts": QUICK_PROMPTS,
            "subagents": subagents,
            "project_context": project_context,
        }
