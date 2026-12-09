# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.mysql import JSON as MySQLJSON
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class DefectModel(ModelMixin, UserMixin):
    """项目缺陷表"""

    __tablename__: str = "project_defect"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_project_defect_code"),
        {"comment": "项目缺陷表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("project_project.id", ondelete="CASCADE"), nullable=False, comment="项目ID"
    )
    requirement_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_requirement.id", ondelete="SET NULL"),
        nullable=True,
        comment="关联需求ID",
    )
    test_case_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_test_case.id", ondelete="SET NULL"),
        nullable=True,
        comment="关联用例ID",
    )
    iteration_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_iteration.id", ondelete="SET NULL"),
        nullable=True,
        comment="迭代ID",
    )
    test_plan_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_test_plan.id", ondelete="SET NULL"),
        nullable=True,
        comment="测试计划ID",
    )
    title: Mapped[str] = mapped_column(String(256), nullable=False, comment="缺陷标题")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="缺陷编码")
    severity: Mapped[str] = mapped_column(
        String(16), nullable=False, default="major", comment="严重程度"
    )
    priority: Mapped[str] = mapped_column(String(16), nullable=False, default="P2", comment="优先级")
    defect_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="open",
        comment="缺陷状态: open/confirmed/in_progress/fixed/verified/closed/reopened",
    )
    reporter_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("sys_user.id", ondelete="SET NULL"), nullable=True, comment="报告人ID"
    )
    assignee_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("sys_user.id", ondelete="SET NULL"), nullable=True, comment="处理人ID"
    )
    cc_ids: Mapped[list | None] = mapped_column(
        JSON().with_variant(MySQLJSON(), "mysql"),
        nullable=True,
        comment="抄送用户ID列表",
    )
    environment: Mapped[str | None] = mapped_column(String(128), nullable=True, comment="发现环境")
    steps_to_reproduce: Mapped[str | None] = mapped_column(Text, nullable=True, comment="复现步骤")
    resolution: Mapped[str | None] = mapped_column(Text, nullable=True, comment="解决方案")
    found_version_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_version.id", ondelete="SET NULL"),
        nullable=True,
        comment="发现版本ID",
    )
    fixed_version_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_version.id", ondelete="SET NULL"),
        nullable=True,
        comment="修复版本ID",
    )
