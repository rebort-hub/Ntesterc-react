# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppLaunchTimeModel(ModelMixin, UserMixin):
    """启动耗时记录"""

    __tablename__: str = "apptest_launch_time"
    __table_args__ = {"comment": "启动耗时记录表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), comment="记录名称")
    platform: Mapped[str] = mapped_column(String(32), nullable=False, default="android", comment="平台")
    package_name: Mapped[str] = mapped_column(String(256), nullable=True, comment="包名/bundleId")
    cold_start_ms: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="冷启动耗时ms")
    warm_start_ms: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="热启动耗时ms")
