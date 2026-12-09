# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiElementPageModel(ModelMixin, UserMixin):
    """UI 元素页面目录"""

    __tablename__: str = "uitest_element_page"
    __table_args__ = ({"comment": "UI元素页面目录表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    parent_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("uitest_element_page.id", ondelete="SET NULL"),
        nullable=True,
        comment="父页面ID",
    )
    name: Mapped[str] = mapped_column(String(128), comment="页面名称")
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0, comment="排序")


class UiElementModel(ModelMixin, UserMixin):
    """UI 元素库"""

    __tablename__: str = "uitest_element"
    __table_args__ = ({"comment": "UI元素库表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    page_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("uitest_element_page.id", ondelete="SET NULL"),
        nullable=True,
        comment="所属页面ID",
    )
    name: Mapped[str] = mapped_column(String(128), comment="元素名称")
    page_name: Mapped[str | None] = mapped_column(String(128), nullable=True, comment="所属页面名称")
    locator_strategy: Mapped[str] = mapped_column(String(32), nullable=False, default="css", comment="定位策略")
    locator_value: Mapped[str | None] = mapped_column(Text, nullable=True, comment="定位值")
    element_type: Mapped[str] = mapped_column(String(64), nullable=False, default="input", comment="元素类型")
    element_status: Mapped[str] = mapped_column(String(16), nullable=False, default="enabled", comment="enabled/disabled")
    tags_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="标签JSON")
    is_recycled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, comment="是否在回收站")
