# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class TestCaseModel(ModelMixin, UserMixin):
    """项目测试用例表"""

    __tablename__: str = "project_test_case"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_project_test_case_code"),
        {"comment": "项目测试用例表"},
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
    module_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_test_case_module.id", ondelete="SET NULL"),
        nullable=True,
        comment="所属模块ID",
    )
    title: Mapped[str] = mapped_column(String(256), nullable=False, comment="用例标题")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="用例编码")
    case_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="functional", comment="用例类型"
    )
    priority: Mapped[str] = mapped_column(String(16), nullable=False, default="P2", comment="优先级")
    precondition: Mapped[str | None] = mapped_column(Text, nullable=True, comment="前置条件")
    steps: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="测试步骤JSON")
    expected_result: Mapped[str | None] = mapped_column(Text, nullable=True, comment="预期结果")
    case_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="draft",
        comment="用例状态: draft/review/approved/deprecated",
    )
    automation_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="manual",
        comment="自动化状态: manual/semi_auto/full_auto",
    )
