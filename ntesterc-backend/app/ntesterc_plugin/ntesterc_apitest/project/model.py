# @author: ntesterc

from sqlalchemy import Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoProjectModel(ModelMixin, UserMixin):
    """接口自动化项目表"""

    __tablename__: str = "apitest_project"
    __table_args__ = (
        UniqueConstraint("code", name="uq_apitest_project_code"),
        {"comment": "接口自动化项目表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="项目名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="项目编码")
    owner_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="负责人ID")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")
