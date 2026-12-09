# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppExecutionModel(ModelMixin, UserMixin):
    """执行记录"""

    __tablename__: str = "apptest_execution"
    __table_args__ = {"comment": "执行记录表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="执行名称")
    run_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending", comment="pending/running/passed/failed"
    )
    platform: Mapped[str] = mapped_column(String(32), nullable=False, default="android", comment="平台")
    device_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("apptest_device.id", ondelete="SET NULL"), nullable=True, comment="设备ID"
    )
    case_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("apptest_case.id", ondelete="SET NULL"), nullable=True, comment="用例ID"
    )
    progress: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="进度0-100")
    result_summary: Mapped[str | None] = mapped_column(Text, nullable=True, comment="结果摘要JSON")
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="开始时间")
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="结束时间")
    is_recycled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, comment="是否在回收站")
