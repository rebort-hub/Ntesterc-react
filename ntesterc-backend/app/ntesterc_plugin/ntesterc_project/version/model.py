# @author: ntesterc

from datetime import date

from sqlalchemy import Boolean, Date, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class VersionModel(ModelMixin, UserMixin):
    """项目版本表"""

    __tablename__: str = "project_version"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_project_version_code"),
        {"comment": "项目版本表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("project_project.id", ondelete="CASCADE"), nullable=False, comment="项目ID"
    )
    name: Mapped[str] = mapped_column(String(64), nullable=False, comment="版本名称")
    code: Mapped[str] = mapped_column(String(32), nullable=False, comment="版本号")
    version_status: Mapped[str] = mapped_column(
        String(32),
        nullable=False,
        default="draft",
        comment="版本状态: draft/released/deprecated",
    )
    release_date: Mapped[date | None] = mapped_column(Date, nullable=True, comment="发布日期")
    change_log: Mapped[str | None] = mapped_column(String(2000), nullable=True, comment="变更内容")
    is_current: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, comment="是否当前版本")
