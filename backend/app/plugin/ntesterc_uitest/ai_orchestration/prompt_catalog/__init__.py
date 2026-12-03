# @author: ntesterc

"""UI 自动化 AI 提示词与约束规则"""

from .catalog import (
    build_template_catalog,
    get_template_by_id,
    get_variable_schema,
    list_prompt_templates,
    render_template,
    render_template_by_id,
)
from .variables import VARIABLE_SCHEMA

__all__ = [
    "VARIABLE_SCHEMA",
    "build_template_catalog",
    "get_template_by_id",
    "get_variable_schema",
    "list_prompt_templates",
    "render_template",
    "render_template_by_id",
]
