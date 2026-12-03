# @author: ntesterc



from __future__ import annotations

from typing import Any

from .templates_data import PROMPT_TEMPLATES
from .variables import VARIABLE_SCHEMA


def get_variable_schema() -> dict[str, str]:
    return dict(VARIABLE_SCHEMA)


def list_prompt_templates() -> list[dict[str, Any]]:
    return [
        {
            "id": item["id"],
            "title": item["title"],
            "variables": list(item.get("variables") or []),
        }
        for item in PROMPT_TEMPLATES
    ]


def get_template_by_id(template_id: str) -> dict[str, Any] | None:
    for item in PROMPT_TEMPLATES:
        if item["id"] == template_id:
            return item
    return None


def render_template(template_body: str, variables: dict[str, Any] | None = None) -> str:
    rendered = template_body
    for key, value in (variables or {}).items():
        rendered = rendered.replace(f"{{{{{key}}}}}", str(value))
    return rendered


def render_template_by_id(template_id: str, variables: dict[str, Any] | None = None) -> str:
    item = get_template_by_id(template_id)
    if not item:
        raise KeyError(f"模板不存在: {template_id}")
    return render_template(str(item["body"]), variables)


def build_template_catalog() -> dict[str, Any]:
    return {
        "variable_schema": get_variable_schema(),
        "templates": [
            {
                "id": item["id"],
                "title": item["title"],
                "body": item["body"],
                "variables": list(item.get("variables") or []),
            }
            for item in PROMPT_TEMPLATES
        ],
    }
