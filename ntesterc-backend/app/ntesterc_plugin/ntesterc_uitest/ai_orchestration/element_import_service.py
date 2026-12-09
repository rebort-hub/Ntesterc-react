# @author: ntesterc

"""AI 探索结果导入元素库。"""

from __future__ import annotations

import json
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..element.crud import UiElementCRUD, UiElementPageCRUD
from ..element.schema import UiElementCreateSchema, UiElementPageCreateSchema


def _normalize_strategy(raw: str) -> str:
    value = (raw or "css").strip().lower()
    mapping = {
        "css": "css",
        "xpath": "xpath",
        "id": "id",
        "text": "text",
        "role": "role",
        "placeholder": "placeholder",
        "label": "label",
        "testid": "css",
        "data-testid": "css",
    }
    return mapping.get(value, "css")


def _guess_element_type(tag: str, role: str) -> str:
    tag_l = (tag or "").lower()
    role_l = (role or "").lower()
    if role_l in {"button", "link"} or tag_l == "button":
        return "button"
    if role_l in {"textbox", "searchbox"} or tag_l in {"input", "textarea"}:
        return "input"
    if tag_l == "select":
        return "select"
    if tag_l == "a":
        return "link"
    return "other"


class UiAutoAiElementImportService:
    @classmethod
    async def _ensure_page(cls, auth: AuthSchema, project_id: int, page_name: str) -> int | None:
        name = (page_name or "默认页面").strip()[:128]
        rows = await UiElementPageCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id), "name": ("eq", name)},
        )
        if rows:
            return int(rows[0].id)
        created = await UiElementPageCRUD(auth).create_obj_crud(
            data=UiElementPageCreateSchema(project_id=project_id, name=name)
        )
        return int(created.id) if created else None

    @classmethod
    def _parse_elements_payload(cls, elements: list[dict[str, Any]]) -> list[dict[str, Any]]:
        parsed: list[dict[str, Any]] = []
        for idx, item in enumerate(elements):
            if not isinstance(item, dict):
                continue
            name = str(
                item.get("name")
                or item.get("label")
                or item.get("text")
                or item.get("selector")
                or f"element-{idx + 1}"
            ).strip()[:128]
            strategy = _normalize_strategy(
                str(item.get("locator_strategy") or item.get("strategy") or item.get("type") or "css")
            )
            locator = str(
                item.get("locator_value")
                or item.get("selector")
                or item.get("locator")
                or item.get("value")
                or ""
            ).strip()
            if not locator and item.get("role") and item.get("name"):
                strategy = "role"
                locator = f"role={item.get('role')}[name=\"{item.get('name')}\"]"
            if not locator:
                continue
            parsed.append(
                {
                    "name": name,
                    "locator_strategy": strategy,
                    "locator_value": locator,
                    "element_type": _guess_element_type(
                        str(item.get("tag") or ""),
                        str(item.get("role") or ""),
                    ),
                    "page_name": str(item.get("page_name") or item.get("page") or "").strip(),
                    "tags": item.get("tags") or ["ai-import"],
                }
            )
        return parsed

    @classmethod
    async def import_elements(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        page_name: str,
        elements: list[dict[str, Any]],
        skip_duplicates: bool = True,
    ) -> dict[str, Any]:
        if not elements:
            raise CustomException(msg="elements 不能为空")
        parsed = cls._parse_elements_payload(elements)
        if not parsed:
            raise CustomException(msg="未解析到有效元素，请提供 selector/locator_value")

        default_page_name = (page_name or "AI 探索页面").strip()
        page_id = await cls._ensure_page(auth, project_id, default_page_name)
        existing = await UiElementCRUD(auth).list(search={"project_id": ("eq", project_id)})
        existing_keys = {
            (str(row.locator_strategy), str(row.locator_value or ""))
            for row in existing
        }

        created = 0
        skipped = 0
        for item in parsed:
            key = (item["locator_strategy"], item["locator_value"])
            if skip_duplicates and key in existing_keys:
                skipped += 1
                continue
            target_page_id = page_id
            item_page = item.get("page_name")
            if item_page:
                target_page_id = await cls._ensure_page(auth, project_id, item_page) or page_id
            await UiElementCRUD(auth).create_obj_crud(
                data=UiElementCreateSchema(
                    project_id=project_id,
                    page_id=target_page_id,
                    name=item["name"],
                    page_name=item_page or default_page_name,
                    locator_strategy=item["locator_strategy"],
                    locator_value=item["locator_value"],
                    element_type=item["element_type"],
                    tags_json=json.dumps(item.get("tags") or ["ai-import"], ensure_ascii=False),
                    description="AI 探索自动导入",
                )
            )
            existing_keys.add(key)
            created += 1

        return {
            "project_id": project_id,
            "page_id": page_id,
            "created": created,
            "skipped": skipped,
            "total_parsed": len(parsed),
        }
