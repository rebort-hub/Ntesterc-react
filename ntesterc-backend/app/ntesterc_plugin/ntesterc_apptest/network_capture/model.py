# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppNetworkCaptureModel(ModelMixin, UserMixin):
    """抓包会话"""

    __tablename__: str = "apptest_network_capture"
    __table_args__ = {"comment": "抓包会话表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="会话名称")
    platform: Mapped[str] = mapped_column(String(32), nullable=False, default="android", comment="平台")
    device_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="设备ID")
    package_name: Mapped[str | None] = mapped_column(String(256), nullable=True, comment="包名")
    filter_host: Mapped[str | None] = mapped_column(String(256), nullable=True, comment="Host过滤")
    capture_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="draft", comment="draft/running/done"
    )
    summary_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="抓包摘要JSON")
    request_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="命中请求数")
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="开始时间")
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="结束时间")
