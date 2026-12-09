# -*- coding: utf-8 -*-
"""执行前解析元素库 ID → Playwright locator action。"""
from __future__ import annotations

from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..element.model import UiElementModel

_STRATEGY_LOCATOR: dict[str, tuple[int, int]] = {
    "css": (1, 1),
    "xpath": (1, 1),
    "id": (2, 1),
    "text": (2, 2),
    "label": (2, 3),
    "title": (2, 4),
    "placeholder": (2, 5),
    "alt": (2, 6),
    "role": (2, 7),
}


def _apply_element_to_action(action: dict[str, Any], element_row: UiElementModel, *, target: bool = False) -> None:
    strategy = (element_row.locator_strategy or "css").lower()
    value = element_row.locator_value or ""
    locator, locator_select = _STRATEGY_LOCATOR.get(strategy, (1, 1))
    prefix = "target_" if target else ""
    action[f"{prefix}locator"] = locator
    if locator == 1:
        action["element" if not target else "target"] = value
    else:
        action["element" if not target else "target"] = value.lstrip("#") if locator_select == 1 else value
        action[f"{prefix}locator_select"] = locator_select
        if element_row.tags_json and locator_select == 7:
            try:
                import json

                extra = json.loads(element_row.tags_json)
                if isinstance(extra, dict) and extra.get("role"):
                    action["role"] = extra.get("role")
            except json.JSONDecodeError:
                pass


async def _load_element(db: AsyncSession, element_id: int) -> UiElementModel | None:
    sql = select(UiElementModel).where(
        UiElementModel.id == element_id,
        UiElementModel.is_deleted == False,  # noqa: E712
        UiElementModel.is_recycled == False,  # noqa: E712
    )
    result = await db.execute(sql)
    return result.scalar_one_or_none()


async def resolve_script_elements(
    db: AsyncSession,
    script: list[dict[str, Any]],
    menu_id: int | None = None,
) -> list[dict[str, Any]]:
    """递归解析 script 中的 element_id / target_id。"""
    result: list[dict[str, Any]] = []
    for step in script:
        step = dict(step)
        if menu_id is not None:
            step["menu_id"] = menu_id
        action = dict(step.get("action") or {})

        if step.get("type") == 4 and action.get("target_type") == 2:
            target_ids = action.get("target_id") or action.get("targetId") or []
            if target_ids:
                tid = int(target_ids[-1] if isinstance(target_ids, list) else target_ids)
                el = await _load_element(db, tid)
                if el:
                    _apply_element_to_action(action, el, target=True)

        el_type = action.get("type")
        if el_type == 2 or action.get("element_id") or action.get("elementId"):
            eid_path = action.get("element_id") or action.get("elementId") or []
            if eid_path:
                eid = int(eid_path[-1] if isinstance(eid_path, list) else eid_path)
                el = await _load_element(db, eid)
                if el:
                    _apply_element_to_action(action, el)
                    action["type"] = 1

        step["action"] = action
        children = step.get("children")
        if children:
            step["children"] = await resolve_script_elements(db, children, menu_id)
        result.append(step)
    return result
