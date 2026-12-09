# -*- coding: utf-8 -*-
# @author: ntesterc

from sqlalchemy import Boolean, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class UiJobModel(ModelMixin, UserMixin):
    """执行任务"""

    __tablename__: str = "uitest_job"
    __table_args__ = {"comment": "执行任务表"}
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("uitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[...] = mapped_column(String(128), comment="任务名称")
    job_status: Mapped[...] = mapped_column(String(32), nullable=False, default="pending", comment="pending/running/passed/failed")
    case_id: Mapped[...] = mapped_column(Integer, nullable=True, comment="用例ID")
    agent_id: Mapped[...] = mapped_column(Integer, nullable=True, comment="AgentID")
    result_summary: Mapped[str | None] = mapped_column(Text, nullable=True, comment="结果摘要JSON")
    dispatch_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="派发配置JSON")
    runtime_json: Mapped[str | None] = mapped_column(Text, nullable=True, comment="运行时状态JSON")
    is_recycled: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False, comment="是否在回收站")
