# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiCaseSuiteModel(ModelMixin, UserMixin):
    """UI用例集"""

    __tablename__: str = "uitest_case_suite"
    __table_args__ = ({"comment": "UI用例集表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    parent_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("uitest_case_suite.id", ondelete="SET NULL"),
        nullable=True,
        comment="父用例集ID",
    )
    name: Mapped[str] = mapped_column(String(128), comment="用例集名称")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
