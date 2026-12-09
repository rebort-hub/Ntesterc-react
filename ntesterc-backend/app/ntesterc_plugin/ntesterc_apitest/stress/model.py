# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoStressJobModel(ModelMixin, UserMixin):
    """接口压测任务表"""

    __tablename__: str = "apitest_stress_job"
    __table_args__ = ({"comment": "接口自动化压测任务表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    request_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apitest_request.id", ondelete="SET NULL"),
        nullable=True,
        comment="接口ID",
    )
    name: Mapped[str] = mapped_column(String(255), nullable=False, default="stress", comment="任务名称")
    config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="压测配置JSON")
    report: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="压测报告JSON")
    job_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending", comment="任务状态: pending/running/done/failed"
    )
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True, comment="失败原因")
