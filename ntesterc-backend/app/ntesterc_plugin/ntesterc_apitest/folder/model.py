# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoFolderModel(ModelMixin, UserMixin):
    """接口目录表"""

    __tablename__: str = "apitest_folder"
    __table_args__ = (
        UniqueConstraint("project_id", "parent_id", "name", name="uq_apitest_folder_name"),
        {"comment": "接口自动化目录表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    parent_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apitest_folder.id", ondelete="CASCADE"),
        nullable=True,
        comment="父目录ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="目录名称")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
