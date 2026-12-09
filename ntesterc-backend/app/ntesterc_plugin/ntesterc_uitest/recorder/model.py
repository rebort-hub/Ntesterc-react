# @author: ntesterc

from datetime import datetime

from sqlalchemy import DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiRecorderSessionModel(ModelMixin, UserMixin):
    """Chrome 插件 UI 步骤录制会话"""

    __tablename__: str = "uitest_recorder_session"
    __table_args__ = ({"comment": "UI自动化录制会话表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    session_key: Mapped[str] = mapped_column(String(64), nullable=False, unique=True, comment="会话Key")
    recorder_token: Mapped[str] = mapped_column(String(128), nullable=False, comment="推送令牌")
    session_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="active", comment="状态: active/closed/expired"
    )
    expires_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="过期时间")
    step_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="步骤数")
    session_meta: Mapped[str | None] = mapped_column(Text, nullable=True, comment="扩展元数据JSON")


class UiRecorderStepModel(ModelMixin, UserMixin):
    """录制 UI 操作步骤"""

    __tablename__: str = "uitest_recorder_step"
    __table_args__ = ({"comment": "UI自动化录制步骤表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    session_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_recorder_session.id", ondelete="CASCADE"),
        nullable=False,
        comment="会话ID",
    )
    step_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="步骤序号")
    action: Mapped[str] = mapped_column(String(32), nullable=False, default="click", comment="操作类型")
    selector_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="定位器JSON")
    value: Mapped[str | None] = mapped_column(Text, nullable=True, comment="输入值或断言内容")
    page_url: Mapped[str | None] = mapped_column(String(4000), nullable=True, comment="页面URL")
    screenshot_url: Mapped[str | None] = mapped_column(String(1024), nullable=True, comment="截图URL")
    recorded_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="录制时间")
    step_meta: Mapped[str | None] = mapped_column(Text, nullable=True, comment="扩展元数据JSON")
