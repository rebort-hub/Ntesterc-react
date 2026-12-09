# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiAgentModel(ModelMixin, UserMixin):
    """测试Agent"""

    __tablename__: str = "uitest_agent"
    __table_args__ = (
        UniqueConstraint("agent_key", name="uq_uitest_agent_key"),
        {"comment": "测试Agent表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    name: Mapped[...] = mapped_column(String(128), comment="Agent名称")
    agent_key: Mapped[...] = mapped_column(String(64), comment="Agent唯一标识")
    host_name: Mapped[...] = mapped_column(String(128), nullable=True, comment="主机名")
    agent_version: Mapped[...] = mapped_column(String(32), nullable=True, comment="Agent版本")
    browser_type: Mapped[...] = mapped_column(String(32), nullable=False, default="chromium", comment="浏览器类型")
    agent_status: Mapped[...] = mapped_column(String(32), nullable=False, default="offline", comment="offline/online/busy")
    agent_token: Mapped[str] = mapped_column(String(128), nullable=False, default="", comment="通信Token")
    concurrency: Mapped[int] = mapped_column(Integer, nullable=False, default=1, comment="最大并发")
    labels_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="标签JSON")
    instance_code: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="实例展示编码")
    cdp_url: Mapped[str | None] = mapped_column(String(1024), nullable=True, comment="CDP调试地址")
    current_url: Mapped[str | None] = mapped_column(String(2048), nullable=True, comment="当前页面URL")
    viewport_width: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="视口宽度")
    viewport_height: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="视口高度")
    os_name: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="操作系统")
    ip_address: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="IP地址")
    preview_image_url: Mapped[str | None] = mapped_column(String(1024), nullable=True, comment="最近截图URL")
    metrics_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="运行指标JSON")
