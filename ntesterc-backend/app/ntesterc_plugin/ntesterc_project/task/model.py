# @author: ntesterc

from datetime import date

from sqlalchemy import Date, ForeignKey, Integer, Numeric, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ProjectTaskModel(ModelMixin, UserMixin):
    """项目任务表（与定时任务 task 插件区分）"""

    __tablename__: str = "project_task"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_project_task_code"),
        {"comment": "项目任务表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("project_project.id", ondelete="CASCADE"), nullable=False, comment="项目ID"
    )
    requirement_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_requirement.id", ondelete="SET NULL"),
        nullable=True,
        comment="需求ID",
    )
    iteration_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_iteration.id", ondelete="SET NULL"),
        nullable=True,
        comment="迭代ID",
    )
    title: Mapped[str] = mapped_column(String(256), nullable=False, comment="任务标题")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="任务编码")
    task_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="todo",
        comment="任务状态: todo/in_progress/review/done/blocked",
    )
    priority: Mapped[str] = mapped_column(String(16), nullable=False, default="P2", comment="优先级")
    assignee_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("sys_user.id", ondelete="SET NULL"), nullable=True, comment="负责人ID"
    )
    due_date: Mapped[date | None] = mapped_column(Date, nullable=True, comment="截止日期")
    estimate_hours: Mapped[float | None] = mapped_column(
        Numeric(10, 2), nullable=True, comment="预估工时"
    )
    actual_hours: Mapped[float | None] = mapped_column(
        Numeric(10, 2), nullable=True, comment="实际工时"
    )
