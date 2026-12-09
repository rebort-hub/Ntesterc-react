# @author: ntesterc

"""解析 UI 自动化编排所需的外部 MCP 配置。"""

from __future__ import annotations

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_plugin.ntesterc_ai.ai_chat.service import AiChatService
from app.ntesterc_plugin.ntesterc_ai.ai_mcp.crud import AiMcpCRUD
from app.ntesterc_plugin.ntesterc_ai.ai_mcp.schema import AiMcpOutSchema

from .constants import MCP_BROWSER_CATEGORY


class UiAutoAiMcpResolver:
    """平台 MCP 配置管理模块读取 MCP 服务。"""

    @classmethod
    def _mcp_summary(cls, row: dict[str, Any]) -> dict[str, Any]:
        return {
            "id": row.get("id"),
            "name": row.get("name"),
            "type": row.get("type"),
            "category": row.get("category"),
            "abstract": row.get("abstract") or row.get("description") or "",
            "status": row.get("status"),
        }

    @classmethod
    async def list_enabled_mcps(
        cls,
        auth: AuthSchema,
        *,
        category: str | None = None,
    ) -> list[dict[str, Any]]:
        search: dict[str, Any] = {"status": ("eq", "0")}
        if category:
            search["category"] = ("eq", category)
        rows = await AiMcpCRUD(auth).list_ai_mcp_crud(
            search=search,
            order_by=[{"name": "asc"}],
        )
        return [cls._mcp_summary(AiMcpOutSchema.model_validate(row).model_dump()) for row in rows]

    @classmethod
    async def list_browser_automation_mcps(cls, auth: AuthSchema) -> list[dict[str, Any]]:
        return await cls.list_enabled_mcps(auth, category=MCP_BROWSER_CATEGORY)

    @classmethod
    async def resolve_mcp_configs(cls, auth: AuthSchema, names: list[str] | None) -> list[dict[str, Any]]:
        """ai_mcp 表解析已启用的 MCP 完整配置"""
        return await AiChatService.get_enabled_mcp_configs(auth=auth, names=names)

    @classmethod
    async def resolve_external_tool_names(
        cls,
        auth: AuthSchema,
        configured_names: list[str] | None,
    ) -> list[str]:
        """
        解析主编排智能体应绑定的 externalTools 名称列表。
        优先使用智能体已配置的名称；若为空则自动绑定平台「浏览器自动化」分类下已启用的 MCP。
        """
        clean = AiChatService._deduplicate_str_list(configured_names)
        if clean:
            resolved = await cls.resolve_mcp_configs(auth, clean)
            return [str(item.get("name")) for item in resolved if item.get("name")]
        browser_mcps = await cls.list_browser_automation_mcps(auth)
        return [str(item["name"]) for item in browser_mcps if item.get("name")]

    @classmethod
    async def build_mcp_status(cls, auth: AuthSchema, external_tool_names: list[str]) -> dict[str, Any]:
        configured = await cls.resolve_mcp_configs(auth, external_tool_names)
        configured_names = {str(item.get("name")) for item in configured}
        missing = [name for name in external_tool_names if name not in configured_names]
        browser_available = await cls.list_browser_automation_mcps(auth)
        disabled_rows = await AiMcpCRUD(auth).list_ai_mcp_crud(
            search={"status": ("eq", "1"), "category": ("eq", MCP_BROWSER_CATEGORY)},
            order_by=[{"name": "asc"}],
        )
        disabled_browser = [
            cls._mcp_summary(AiMcpOutSchema.model_validate(row).model_dump()) for row in disabled_rows
        ]
        setup_hint = ""
        if not configured:
            if disabled_browser and not browser_available:
                names = "、".join(str(item.get("name") or "") for item in disabled_browser if item.get("name"))
                setup_hint = (
                    f"检测到浏览器自动化 MCP（{names}）仍为「禁用」状态。"
                    "请在「AI 资源配置 → MCP 服务」中将其启用，然后刷新本页。"
                )
            else:
                setup_hint = (
                    "请在「AI 资源配置 → MCP 服务」中新增并启用浏览器自动化 MCP（如 playwright-test），"
                    "分类选「浏览器自动化」，保存后刷新本页；平台会自动绑定到「UI 测试编排」智能体。"
                )
        return {
            "external_tools": external_tool_names,
            "configured_servers": [cls._mcp_summary(item) for item in configured],
            "missing_servers": missing,
            "browser_automation_available": browser_available,
            "browser_automation_disabled": disabled_browser,
            "setup_hint": setup_hint,
        }
