# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiProjectModel(ModelMixin, UserMixin):
    """UI项目"""

    __tablename__: str = "uitest_project"
    __table_args__ = (
        UniqueConstraint("code", name="uq_uitest_project_code"),
        {"comment": "UI项目表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    name: Mapped[...] = mapped_column(String(128), comment="项目名称")
    code: Mapped[...] = mapped_column(String(64), comment="项目编码")
    base_url: Mapped[...] = mapped_column(String(1024), nullable=True, comment="基础URL")
    local_path: Mapped[...] = mapped_column(String(1024), nullable=True, comment="本地项目路径")
    owner_id: Mapped[...] = mapped_column(Integer, nullable=True, comment="负责人ID")
    sort_order: Mapped[...] = mapped_column(Integer, nullable=False, default=0, comment="排序")
