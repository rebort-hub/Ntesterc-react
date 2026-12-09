# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppRecorderSessionModel(ModelMixin, UserMixin):
    """APP 设备操作录制会话"""

    __tablename__: str = "apptest_recorder_session"
    __table_args__ = ({"comment": "APP自动化录制会话表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    session_key: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, comment="会话Key")
    recorder_token: Mapped[str] = mapped_column(String(128), nullable=False, comment="推送令牌")
    session_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="active", comment="状态: active/closed/expired"
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="过期时间")
    step_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="步骤数")
    session_meta: Mapped[str | None] = mapped_column(Text, nullable=True, comment="扩展元数据JSON")


class AppRecorderStepModel(ModelMixin, UserMixin):
    """APP 录制操作步骤"""

    __tablename__: str = "apptest_recorder_step"
    __table_args__ = ({"comment": "APP自动化录制步骤表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    session_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_recorder_session.id", ondelete="CASCADE"),
        nullable=False,
        comment="会话ID",
    )
    step_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="步骤序号")
    action: Mapped[str] = mapped_column(String(32), nullable=False, default="tap", comment="操作类型")
    locator_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="定位器JSON")
    value: Mapped[str | None] = mapped_column(Text, nullable=True, comment="输入值或扩展内容")
    package_name: Mapped[str | None] = mapped_column(String(256), nullable=True, comment="关联包名")
    screenshot_url: Mapped[str | None] = mapped_column(String(1024), nullable=True, comment="截图URL")
    recorded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="录制时间")
    step_meta: Mapped[str | None] = mapped_column(Text, nullable=True, comment="扩展元数据JSON")
