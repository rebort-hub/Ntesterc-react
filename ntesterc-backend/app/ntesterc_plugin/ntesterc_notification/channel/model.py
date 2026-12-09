# @author: ntesterc

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class NotificationChannelModel(ModelMixin, UserMixin):
    """通知渠道配置"""

    __tablename__: str = "notice"
    __table_args__ = (
        UniqueConstraint("scope_type", "project_id", "code", name="uq_notice_code"),
        {"comment": "通知渠道配置表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    scope_type: Mapped[str] = mapped_column(
        String(16), nullable=False, default="platform", comment="作用域: platform|project"
    )
    project_id: Mapped[int | None] = mapped_column(
        Integer,
        nullable=True,
        comment="项目ID，platform 级为空",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="渠道名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="渠道编码")
    channel_type: Mapped[str] = mapped_column(String(32), nullable=False, comment="渠道类型")
    config_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True, comment="加密配置JSON")
    channel_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="active", comment="active|disabled"
    )
    is_default: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, comment="是否默认渠道")
    remark: Mapped[str | None] = mapped_column(Text, nullable=True, comment="备注")
