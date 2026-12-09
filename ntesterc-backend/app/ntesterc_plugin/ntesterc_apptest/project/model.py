# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppProjectModel(ModelMixin, UserMixin):
    """APP项目"""

    __tablename__: str = "apptest_project"
    __table_args__ = (
        UniqueConstraint("code", name="uq_apptest_project_code"),
        {"comment": "APP项目表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    name: Mapped[str] = mapped_column(String(128), comment="项目名称")
    code: Mapped[str] = mapped_column(String(64), comment="项目编码")
    owner_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="负责人ID")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
