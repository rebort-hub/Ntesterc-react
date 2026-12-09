# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiCaseModel(ModelMixin, UserMixin):
    """UI用例"""

    __tablename__: str = "uitest_case"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_uitest_case_code"),
        {"comment": "UI用例表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[...] = mapped_column(String(128), comment="用例名称")
    code: Mapped[...] = mapped_column(String(64), comment="用例编码")
    browser_type: Mapped[...] = mapped_column(String(32), nullable=False, default="chromium", comment="浏览器类型")
    case_status: Mapped[...] = mapped_column(String(32), nullable=False, default="draft", comment="draft/active/archived")
    base_url: Mapped[...] = mapped_column(String(1024), nullable=True, comment="基础URL")
    steps_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="步骤JSON")
    suite_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("uitest_case_suite.id", ondelete="SET NULL"),
        nullable=True,
        comment="用例集ID",
    )
    priority: Mapped[str] = mapped_column(String(8), nullable=False, default="P2", comment="优先级")
    case_type: Mapped[str] = mapped_column(String(32), nullable=False, default="ui", comment="用例类型")
    flow_data: Mapped[str | None] = mapped_column(Text, nullable=True, comment="编排流程JSON")
    tags_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="标签JSON")
    is_recycled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, comment="是否在回收站")
