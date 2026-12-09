# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppCaseModel(ModelMixin, UserMixin):
    """APP用例"""

    __tablename__: str = "apptest_case"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apptest_case_code"),
        {"comment": "APP用例表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), comment="用例名称")
    code: Mapped[str] = mapped_column(String(64), comment="用例编码")
    platform: Mapped[str] = mapped_column(String(32), nullable=False, default="android", comment="平台 android/ios/harmonyos")
    case_status: Mapped[str] = mapped_column(String(32), nullable=False, default="draft", comment="draft/active/archived")
    package_name: Mapped[str | None] = mapped_column(String(256), nullable=True, comment="包名/bundleId")
    steps_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="步骤JSON数组")
    suite_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apptest_case_suite.id", ondelete="SET NULL"),
        nullable=True,
        comment="用例集ID",
    )
    flow_data: Mapped[str | None] = mapped_column(Text, nullable=True, comment="编排流程JSON")
