# @author: ntesterc

from datetime import date

from sqlalchemy import Date, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class TestPlanModel(ModelMixin, UserMixin):
    """项目测试计划表"""

    __tablename__: str = "project_test_plan"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_project_test_plan_code"),
        {"comment": "项目测试计划表"},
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
    version_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_version.id", ondelete="SET NULL"),
        nullable=True,
        comment="版本ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="计划名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="计划编码")
    plan_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="draft",
        comment="计划状态: draft/active/completed/archived",
    )
    owner_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("sys_user.id", ondelete="SET NULL"), nullable=True, comment="负责人ID"
    )
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True, comment="开始日期")
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True, comment="结束日期")
    scope_description: Mapped[str | None] = mapped_column(Text, nullable=True, comment="测试范围说明")


class TestPlanCaseModel(ModelMixin):
    """测试计划与用例关联表"""

    __tablename__: str = "project_test_plan_case"
    __table_args__ = (
        UniqueConstraint("test_plan_id", "test_case_id", name="uq_project_test_plan_case"),
        {"comment": "测试计划用例关联表"},
    )

    test_plan_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("project_test_plan.id", ondelete="CASCADE"),
        nullable=False,
        comment="测试计划ID",
    )
    test_case_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("project_test_case.id", ondelete="CASCADE"),
        nullable=False,
        comment="测试用例ID",
    )
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
