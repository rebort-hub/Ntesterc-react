# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppDeviceAgentModel(ModelMixin, UserMixin):
    """APP 设备云节点 Agent（DeviceNode）"""

    __tablename__: str = "apptest_device_agent"
    __table_args__ = {"comment": "APP设备云节点Agent表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="Agent名称")
    host_name: Mapped[str | None] = mapped_column(String(128), nullable=True, comment="主机名")
    agent_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="offline", comment="online/offline/busy"
    )
    os_name: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="操作系统")
    agent_version: Mapped[str | None] = mapped_column(String(32), nullable=True, comment="Agent版本")
    agent_token: Mapped[str] = mapped_column(String(128), nullable=False, default="", comment="通信Token")
    agent_code: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="实例编码")
    capabilities_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="能力JSON")
    metrics_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="运行指标JSON")
    project_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="SET NULL"),
        nullable=True,
        comment="所属项目ID",
    )
