# @author: ntesterc

"""UI 自动化约束提示词模板引擎"""

from __future__ import annotations

from typing import Any

from .prompt_catalog import (
    build_template_catalog,
    render_template,
    render_template_by_id,
)

__all__ = ["build_template_catalog", "render_template", "render_template_by_id"]
