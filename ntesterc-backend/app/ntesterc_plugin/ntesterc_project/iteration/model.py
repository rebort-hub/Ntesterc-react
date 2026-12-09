# @author: ntesterc

from datetime import date

from sqlalchemy import Date, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class IterationModel(ModelMixin, UserMixin):
    """项目迭代表"""

    __tablename__: str = "project_iteration"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_project_iteration_code"),
        {"comment": "项目迭代表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("project_project.id", ondelete="CASCADE"), nullable=False, comment="项目ID"
    )
    version_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_version.id", ondelete="SET NULL"),
        nullable=True,
        comment="版本ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="迭代名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="迭代编码")
    iteration_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="planned",
        comment="迭代状态: planned/active/completed",
    )
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True, comment="开始日期")
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True, comment="结束日期")
    goal: Mapped[str | None] = mapped_column(Text, nullable=True, comment="迭代目标")
