# @author: ntesterc

from datetime import datetime

from sqlalchemy import JSON, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy import DateTime

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoRunPlanModel(ModelMixin, UserMixin):
    """多环境执行计划"""

    __tablename__: str = "apitest_run_plan"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apitest_run_plan_code"),
        {"comment": "接口自动化多环境执行计划表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(256), nullable=False, comment="计划名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="计划编码")
    batch_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_run_batch.id", ondelete="CASCADE"),
        nullable=False,
        comment="关联批量作业ID",
    )
    environment_ids: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="环境ID列表")
    execute_strategy: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="sequential_environments",
        comment="parallel_environments|sequential_environments",
    )
    runtime_overrides: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="计划级变量覆盖")
    plan_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="draft", comment="状态: draft/active/archived"
    )
    description: Mapped[str | None] = mapped_column(Text, nullable=True, comment="描述")


class ApiAutoRunPlanExecutionModel(ModelMixin, UserMixin):
    """多环境计划执行实例"""

    __tablename__: str = "apitest_run_plan_execution"
    __table_args__ = ({"comment": "接口自动化多环境计划执行表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    plan_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_run_plan.id", ondelete="CASCADE"),
        nullable=False,
        comment="计划ID",
    )
    run_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending", comment="pending/running/passed/failed/cancelled"
    )
    progress: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="进度0-100")
    environment_results: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="各环境执行结果")
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True, comment="失败原因")
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="开始时间")
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="结束时间")
