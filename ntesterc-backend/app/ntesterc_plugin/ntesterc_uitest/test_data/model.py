# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiTestDataDatasetModel(ModelMixin, UserMixin):
    """UI 自动化测试数据集"""

    __tablename__: str = "uitest_test_dataset"
    __table_args__ = ({"comment": "UI自动化测试数据集表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), comment="数据集名称")
    description: Mapped[str | None] = mapped_column(Text, nullable=True, comment="描述")
    fields_schema: Mapped[str | None] = mapped_column(Text, nullable=True, comment="字段定义 JSON")
    records_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="数据行 JSON")


class UiTestDataParamModel(ModelMixin, UserMixin):
    """UI 自动化项目参数"""

    __tablename__: str = "uitest_test_param"
    __table_args__ = ({"comment": "UI自动化测试参数表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), comment="参数名")
    param_type: Mapped[str] = mapped_column(String(32), default="string", comment="参数类型")
    default_value: Mapped[str | None] = mapped_column(Text, nullable=True, comment="默认值")
    description: Mapped[str | None] = mapped_column(Text, nullable=True, comment="描述")
    source: Mapped[str] = mapped_column(String(32), default="custom", comment="来源 custom|builtin")
