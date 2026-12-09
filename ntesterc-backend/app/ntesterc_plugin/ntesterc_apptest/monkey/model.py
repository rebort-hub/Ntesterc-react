# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppMonkeyTaskModel(ModelMixin, UserMixin):
    """Monkey 随机测试任务"""

    __tablename__: str = "apptest_monkey_task"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apptest_monkey_task_code"),
        {"comment": "APP Monkey测试任务表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="任务名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="任务编码")
    platform: Mapped[str] = mapped_column(
        String(32), nullable=False, default="android", comment="android/ios/harmonyos"
    )
    device_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apptest_device.id", ondelete="SET NULL"),
        nullable=True,
        comment="设备ID",
    )
    package_name: Mapped[str] = mapped_column(String(256), nullable=False, comment="包名/bundleId")
    event_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1000, comment="事件数")
    throttle_ms: Mapped[int] = mapped_column(Integer, nullable=False, default=300, comment="事件间隔ms")
    seed: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="随机种子")
    task_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="draft", comment="draft/running/passed/failed/cancelled"
    )
    progress: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="进度0-100")
    result_summary: Mapped[str | None] = mapped_column(Text, nullable=True, comment="结果摘要JSON")
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="开始时间")
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="结束时间")
