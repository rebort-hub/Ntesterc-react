# @author: ntesterc

from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoSyncTargetModel(ModelMixin, UserMixin):
    """外部同步目标配置表"""

    __tablename__: str = "apitest_sync_target"
    __table_args__ = ({"comment": "接口自动化外部同步目标表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    target_type: Mapped[str] = mapped_column(String(64), nullable=False, comment="目标类型")
    name: Mapped[str] = mapped_column(String(255), nullable=False, default="", comment="目标名称")
    base_url: Mapped[str] = mapped_column(String(2000), nullable=False, default="", comment="推送地址")
    api_token_cipher: Mapped[str | None] = mapped_column(Text, nullable=True, comment="访问令牌")
    extra: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="扩展配置JSON")
    last_sync_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="最近同步时间")


class ApiAutoSyncRecordModel(ModelMixin, UserMixin):
    """同步任务执行记录表"""

    __tablename__: str = "apitest_sync_record"
    __table_args__ = ({"comment": "接口自动化同步任务记录表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    sync_target_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apitest_sync_target.id", ondelete="SET NULL"),
        nullable=True,
        comment="同步目标ID",
    )
    source_name: Mapped[str] = mapped_column(String(255), nullable=False, default="", comment="源名称")
    target_name: Mapped[str] = mapped_column(String(255), nullable=False, default="", comment="目标名称")
    sync_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="success", comment="同步状态: success/failed/running"
    )
    summary: Mapped[str | None] = mapped_column(Text, nullable=True, comment="摘要")
    duration_sec: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="耗时秒")
    detail: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="详情JSON")
