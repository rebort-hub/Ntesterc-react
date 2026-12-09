# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class RequirementModel(ModelMixin, UserMixin):
    """项目需求表"""

    __tablename__: str = "project_requirement"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_project_requirement_code"),
        {"comment": "项目需求表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("project_project.id", ondelete="CASCADE"), nullable=False, comment="项目ID"
    )
    iteration_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_iteration.id", ondelete="SET NULL"),
        nullable=True,
        comment="迭代ID",
    )
    parent_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_requirement.id", ondelete="SET NULL"),
        nullable=True,
        comment="父需求ID",
    )
    title: Mapped[str] = mapped_column(String(256), nullable=False, comment="需求标题")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="需求编码")
    requirement_type: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="story",
        comment="需求类型: epic/story/task/functional",
    )
    priority: Mapped[str] = mapped_column(String(16), nullable=False, default="P2", comment="优先级")
    requirement_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="draft",
        comment="需求状态: draft/review/approved/in_progress/done/rejected",
    )
    assignee_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("sys_user.id", ondelete="SET NULL"), nullable=True, comment="负责人ID"
    )
    content: Mapped[str | None] = mapped_column(Text, nullable=True, comment="需求描述")
    acceptance_criteria: Mapped[str | None] = mapped_column(Text, nullable=True, comment="验收标准")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
