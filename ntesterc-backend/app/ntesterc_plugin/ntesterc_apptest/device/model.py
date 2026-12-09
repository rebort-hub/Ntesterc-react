# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, JSON, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppDeviceModel(ModelMixin, UserMixin):
    """APP 自动化设备（Android ADB / iOS WDA / HarmonyOS HDC）"""

    __tablename__: str = "apptest_device"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apptest_device_code"),
        {"comment": "APP自动化设备表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="设备名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="设备编码")
    platform: Mapped[str] = mapped_column(
        String(32), nullable=False, default="android", comment="android/ios/harmonyos"
    )
    device_kind: Mapped[str] = mapped_column(
        String(32), nullable=False, default="real", comment="emulator/real"
    )
    udid: Mapped[str] = mapped_column(String(128), nullable=False, comment="设备唯一标识")
    device_name: Mapped[str | None] = mapped_column(String(128), nullable=True, comment="系统设备名")
    host: Mapped[str] = mapped_column(String(64), nullable=False, default="127.0.0.1", comment="连接主机")
    port: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="ADB/HDC 端口")
    wda_port: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="iOS WDA 端口")
    os_version: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="系统版本")
    brand: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="设备品牌")
    file_path: Mapped[str | None] = mapped_column(Text, nullable=True, comment="设备封面图URL")
    device_info: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="设备规格JSON")
    connection_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="offline", comment="offline/online/busy/unauthorized"
    )
    session_task_id: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="占用任务ID")
    last_seen_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="最近在线时间")
    extra_config: Mapped[str | None] = mapped_column(Text, nullable=True, comment="扩展配置JSON")
    device_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="active", comment="active/disabled"
    )
