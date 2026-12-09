# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import Boolean, String
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiBrowserRemoteModel(ModelMixin, UserMixin):
    """远程浏览器（CDP）配置。"""

    __tablename__ = "uitest_browser_remote"
    __table_args__ = {"comment": "UI远程浏览器"}

    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="名称")
    endpoint_kind: Mapped[str] = mapped_column(
        String(32), nullable=False, default="cdp", comment="连接类型"
    )
    endpoint_url: Mapped[str] = mapped_column(String(500), nullable=False, default="", comment="连接地址")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, comment="是否启用")
