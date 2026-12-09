# @author: ntesterc

from datetime import datetime

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoRunBatchModel(ModelMixin, UserMixin):
    """批量回归作业定义"""

    __tablename__: str = "apitest_run_batch"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apitest_run_batch_code"),
        {"comment": "接口自动化批量作业表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(256), nullable=False, comment="作业名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="作业编码")
    items: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="作业项JSON")
    environment_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apitest_environment.id", ondelete="SET NULL"),
        nullable=True,
        comment="默认环境ID",
    )
    runtime_overrides: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="运行时变量覆盖")
    fail_fast: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True, comment="遇错即停")
    retry_policy: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="重试策略JSON")
    notify_config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="通知配置JSON")
    batch_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="draft", comment="状态: draft/in_review/active/deprecated"
    )
    publish_gate: Mapped[bool] = mapped_column(
        Boolean, nullable=False, default=True, comment="是否仅允许引用已发布(active)资源"
    )
    description: Mapped[str | None] = mapped_column(Text, nullable=True, comment="描述")
    schedule_config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="定时调度配置JSON")


class ApiAutoRunBatchExecutionModel(ModelMixin, UserMixin):
    """批量作业执行实例"""

    __tablename__: str = "apitest_run_batch_execution"
    __table_args__ = ({"comment": "接口自动化批量作业执行表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    batch_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_run_batch.id", ondelete="CASCADE"),
        nullable=False,
        comment="作业ID",
    )
    environment_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apitest_environment.id", ondelete="SET NULL"),
        nullable=True,
        comment="环境ID",
    )
    run_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending", comment="pending/running/passed/failed/cancelled"
    )
    progress: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="进度0-100")
    total_items: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="总项数")
    passed_items: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="通过项数")
    failed_items: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="失败项数")
    runtime_overrides: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="执行时变量覆盖")
    result_summary: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="结果摘要JSON")
    cancel_requested: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, comment="是否请求取消")
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True, comment="失败原因")
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="开始时间")
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="结束时间")
    worker_node_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="执行节点ID")
    report_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="关联报告ID")
