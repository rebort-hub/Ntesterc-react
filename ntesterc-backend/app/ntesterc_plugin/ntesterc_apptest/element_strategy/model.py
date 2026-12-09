# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppElementStrategyModel(ModelMixin, UserMixin):
    """元素策略"""

    __tablename__: str = "apptest_element_strategy"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apptest_element_strategy_code"),
        {"comment": "元素策略表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="策略名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="策略编码")
    platform: Mapped[str] = mapped_column(String(32), nullable=False, default="android", comment="平台")
    page_name: Mapped[str | None] = mapped_column(String(128), nullable=True, comment="页面/模块名")
    locator_type: Mapped[str] = mapped_column(String(32), nullable=False, default="xpath", comment="定位类型")
    locator_value: Mapped[str | None] = mapped_column(Text, nullable=True, comment="定位表达式")
    timeout_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=5000, comment="超时毫秒")
    strategy_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="active", comment="active/disabled"
    )
