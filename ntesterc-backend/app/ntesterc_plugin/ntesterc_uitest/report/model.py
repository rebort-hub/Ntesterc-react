# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiReportModel(ModelMixin, UserMixin):
    """测试报告"""

    __tablename__: str = "uitest_report"
    __table_args__ = {"comment": "测试报告表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    title: Mapped[...] = mapped_column(String(256), comment="报告标题")
    report_type: Mapped[...] = mapped_column(String(32), nullable=False, default="job", comment="报告类型")
    report_status: Mapped[...] = mapped_column(String(32), nullable=False, default="draft", comment="draft/passed/failed")
    job_id: Mapped[...] = mapped_column(Integer, nullable=True, comment="任务ID")
