# @author: ntesterc

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoCaptureSessionModel(ModelMixin, UserMixin):
    """Chrome 插件流量录制会话"""

    __tablename__: str = "apitest_capture_session"
    __table_args__ = ({"comment": "接口自动化流量录制会话表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    session_key: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, comment="会话Key")
    capture_token: Mapped[str] = mapped_column(String(128), nullable=False, comment="推送令牌")
    session_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="active", comment="状态: active/closed/expired"
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="过期时间")
    entry_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="条目数")
    session_meta: Mapped[str | None] = mapped_column(Text, nullable=True, comment="扩展元数据JSON")


class ApiAutoCaptureEntryModel(ModelMixin, UserMixin):
    """录制流量条目"""

    __tablename__: str = "apitest_capture_entry"
    __table_args__ = ({"comment": "接口自动化流量录制条目表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    session_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_capture_session.id", ondelete="CASCADE"),
        nullable=False,
        comment="会话ID",
    )
    method: Mapped[str] = mapped_column(String(16), nullable=False, default="GET", comment="HTTP方法")
    url: Mapped[str] = mapped_column(String(4000), nullable=False, default="", comment="完整URL")
    path: Mapped[str] = mapped_column(String(2000), nullable=False, default="", comment="路径")
    status_code: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="响应状态码")
    request_headers: Mapped[str | None] = mapped_column(Text, nullable=True, comment="请求头JSON")
    response_headers: Mapped[str | None] = mapped_column(Text, nullable=True, comment="响应头JSON")
    request_body: Mapped[str | None] = mapped_column(Text, nullable=True, comment="请求体")
    response_body: Mapped[str | None] = mapped_column(Text, nullable=True, comment="响应体")
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="耗时毫秒")
    captured_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="捕获时间")
