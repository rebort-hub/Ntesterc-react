# @author: ntesterc

"""UI AI 提示词规则服务"""

from __future__ import annotations

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..prompt_catalog.templates_data import PROMPT_TEMPLATES
from ..prompt_catalog.variables import VARIABLE_SCHEMA
from .crud import UiAutoAiPromptRuleCRUD
from .schema import UiAutoAiPromptRuleCreateSchema, UiAutoAiPromptRuleOutSchema, UiAutoAiPromptRuleUpdateSchema


class UiAutoAiPromptRuleService:
    @classmethod
    def _out(cls, row: Any) -> dict[str, Any]:
        return UiAutoAiPromptRuleOutSchema.model_validate(row).model_dump()

    @classmethod
    async def ensure_registry_seeded(cls, auth: AuthSchema) -> None:
        total = await UiAutoAiPromptRuleCRUD(auth).count_crud()
        if total > 0:
            return
        order = 0
        for key, desc in VARIABLE_SCHEMA.items():
            order += 1
            await UiAutoAiPromptRuleCRUD(auth).create_obj_crud(
                data=UiAutoAiPromptRuleCreateSchema(
                    rule_type="variable",
                    rule_key=key,
                    title=key,
                    content=desc,
                    sort_order=order,
                    is_builtin=True,
                    category="约定变量",
                )
            )
        for item in PROMPT_TEMPLATES:
            order += 1
            await UiAutoAiPromptRuleCRUD(auth).create_obj_crud(
                data=UiAutoAiPromptRuleCreateSchema(
                    rule_type="template",
                    rule_key=str(item["id"]),
                    title=str(item["title"]),
                    content=str(item["body"]),
                    variables_json=list(item.get("variables") or []),
                    sort_order=order,
                    is_builtin=True,
                    category="约束模板",
                )
            )

    @classmethod
    async def build_catalog(cls, auth: AuthSchema) -> dict[str, Any]:
        await cls.ensure_registry_seeded(auth)
        rows = await UiAutoAiPromptRuleCRUD(auth).get_obj_list_crud(
            search={"status": ("eq", "0")},
            order_by=[{"sort_order": "asc"}, {"id": "asc"}],
        )
        variable_schema: dict[str, str] = {}
        templates: list[dict[str, Any]] = []
        for row in rows:
            if row.rule_type == "variable":
                variable_schema[str(row.rule_key)] = str(row.content or "")
            elif row.rule_type == "template":
                templates.append(
                    {
                        "id": str(row.rule_key),
                        "title": str(row.title or row.rule_key),
                        "body": str(row.content or ""),
                        "variables": list(row.variables_json or []),
                        "category": row.category,
                        "is_builtin": bool(row.is_builtin),
                        "rule_id": row.id,
                    }
                )
        return {
            "source": "database",
            "variable_schema": variable_schema,
            "templates": templates,
        }

    @classmethod
    async def list_rules(
        cls,
        auth: AuthSchema,
        *,
        rule_type: str | None = None,
        status: str = "0",
        keyword: str = "",
    ) -> dict[str, Any]:
        await cls.ensure_registry_seeded(auth)
        search: dict[str, Any] = {}
        if rule_type:
            search["rule_type"] = ("eq", rule_type)
        if status:
            search["status"] = ("eq", status)
        rows = await UiAutoAiPromptRuleCRUD(auth).get_obj_list_crud(
            search=search or None,
            order_by=[{"sort_order": "asc"}, {"id": "asc"}],
        )
        items = [cls._out(row) for row in rows]
        if keyword:
            kw = keyword.lower()
            items = [
                item
                for item in items
                if kw in str(item.get("rule_key", "")).lower()
                or kw in str(item.get("title", "")).lower()
            ]
        return {"items": items, "total": len(items)}

    @classmethod
    async def update_rule(cls, auth: AuthSchema, rule_id: int, data: UiAutoAiPromptRuleUpdateSchema) -> dict:
        row = await UiAutoAiPromptRuleCRUD(auth).get_obj_by_id_crud(id=rule_id)
        if not row:
            raise CustomException(msg="规则不存在")
        updated = await UiAutoAiPromptRuleCRUD(auth).update_obj_crud(id=rule_id, data=data)
        if not updated:
            raise CustomException(msg="更新规则失败")
        return cls._out(updated)

    @classmethod
    async def create_rule(cls, auth: AuthSchema, data: UiAutoAiPromptRuleCreateSchema) -> dict:
        data = data.model_copy(update={"is_builtin": False})
        row = await UiAutoAiPromptRuleCRUD(auth).create_obj_crud(data=data)
        if not row:
            raise CustomException(msg="创建规则失败")
        return cls._out(row)

    @classmethod
    async def render_template(cls, auth: AuthSchema, template_id: str, variables: dict[str, Any] | None) -> str:
        catalog = await cls.build_catalog(auth)
        for item in catalog.get("templates") or []:
            if item.get("id") == template_id:
                rendered = str(item.get("body") or "")
                for key, value in (variables or {}).items():
                    rendered = rendered.replace(f"{{{{{key}}}}}", str(value))
                return rendered
        raise CustomException(msg=f"模板不存在: {template_id}")
