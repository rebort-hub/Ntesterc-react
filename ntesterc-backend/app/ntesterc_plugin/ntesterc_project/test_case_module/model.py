# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class TestCaseModuleModel(ModelMixin, UserMixin):
    """项目测试用例模块（分组）"""

    __tablename__: str = "project_test_case_module"
    __table_args__ = ({"comment": "项目测试用例模块表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("project_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    parent_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("project_test_case_module.id", ondelete="SET NULL"),
        nullable=True,
        comment="父模块ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="模块名称")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
