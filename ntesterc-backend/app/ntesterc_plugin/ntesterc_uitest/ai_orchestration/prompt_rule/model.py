# @author: ntesterc

from sqlalchemy import Boolean, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiAutoAiPromptRuleModel(ModelMixin, UserMixin):
    """UI 自动化 AI 提示词规则"""

    __tablename__: str = "uitest_ai_prompt_rule"
    __table_args__ = (
        UniqueConstraint("rule_type", "rule_key", name="uq_ui_ai_prompt_rule_type_key"),
        {"comment": "UI AI 提示词规则表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    rule_type: Mapped[str] = mapped_column(
        String(32), nullable=False, comment="variable | template"
    )
    rule_key: Mapped[str] = mapped_column(String(128), nullable=False, comment="变量名或模板ID")
    title: Mapped[str] = mapped_column(String(256), nullable=False, default="", comment="标题")
    content: Mapped[str] = mapped_column(Text, nullable=False, default="", comment="模板正文或变量说明")
    variables_json: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="模板变量列表")
    category: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="分类")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
    is_builtin: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, comment="是否内置规则")
