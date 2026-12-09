# @author: ntesterc

from datetime import date

from sqlalchemy import Date, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ProjectModel(ModelMixin, UserMixin):
    """项目主表"""

    __tablename__: str = "project_project"
    __table_args__ = (
        UniqueConstraint("code", name="uq_project_project_code"),
        {"comment": "项目表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="项目名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="项目编码")
    project_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="planning",
        comment="项目状态: planning/active/archived",
    )
    owner_id: Mapped[int | None] = mapped_column(
        Integer, ForeignKey("sys_user.id", ondelete="SET NULL"), nullable=True, comment="负责人ID"
    )
    start_date: Mapped[date | None] = mapped_column(Date, nullable=True, comment="开始日期")
    end_date: Mapped[date | None] = mapped_column(Date, nullable=True, comment="结束日期")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
