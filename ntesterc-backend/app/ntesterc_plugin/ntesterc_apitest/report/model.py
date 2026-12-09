# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoRunReportModel(ModelMixin, UserMixin):
    """接口自动化执行报告"""

    __tablename__: str = "apitest_run_report"
    __table_args__ = ({"comment": "接口自动化执行报告表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    report_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="batch", comment="batch|plan|collection"
    )
    source_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="来源ID")
    execution_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="执行实例ID")
    title: Mapped[str] = mapped_column(String(256), nullable=False, default="", comment="报告标题")
    summary: Mapped[str | None] = mapped_column(Text, nullable=True, comment="摘要JSON")
    html_content: Mapped[str | None] = mapped_column(Text, nullable=True, comment="HTML内容")
    report_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="passed", comment="passed|failed|partial"
    )
