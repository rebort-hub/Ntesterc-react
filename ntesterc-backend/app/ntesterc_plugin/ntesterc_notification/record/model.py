# @author: ntesterc

from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class NotificationRecordModel(ModelMixin, UserMixin):
    """通知发送记录"""

    __tablename__: str = "notification_record"
    __table_args__ = ({"comment": "通知发送记录表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    channel_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("notice.id", ondelete="SET NULL"),
        nullable=True,
        comment="渠道ID",
    )
    channel_type: Mapped[str] = mapped_column(String(32), nullable=False, comment="渠道类型")
    channel_name: Mapped[str | None] = mapped_column(String(128), nullable=True, comment="渠道名称快照")
    title: Mapped[str] = mapped_column(String(512), nullable=False, default="", comment="标题")
    content: Mapped[str] = mapped_column(Text, nullable=False, default="", comment="内容")
    recipients: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="接收方列表")
    msg_type: Mapped[str] = mapped_column(String(16), nullable=False, default="text", comment="text|markdown|html")
    send_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="pending", comment="pending|sent|failed"
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True, comment="失败原因")
    source_module: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="来源模块")
    source_ref: Mapped[str | None] = mapped_column(String(128), nullable=True, comment="来源引用")
    response_snapshot: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="渠道响应快照")
    sent_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="发送时间")
