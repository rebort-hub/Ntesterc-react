# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class AppReportModel(ModelMixin, UserMixin):
    """测试报告"""

    __tablename__: str = "apptest_report"
    __table_args__ = {"comment": "测试报告表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apptest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    title: Mapped[str] = mapped_column(String(256), nullable=False, comment="报告标题")
    report_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="execution", comment="execution/monkey/performance/manual"
    )
    report_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="draft", comment="draft/passed/failed"
    )
    execution_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="关联执行ID")
    monkey_task_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="关联Monkey任务ID")
    case_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="关联用例ID")
    summary_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="摘要JSON")
    html_content: Mapped[str | None] = mapped_column(Text, nullable=True, comment="HTML报告")
