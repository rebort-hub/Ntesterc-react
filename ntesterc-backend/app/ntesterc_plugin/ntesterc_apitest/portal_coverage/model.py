# @author: ntesterc

from datetime import datetime

from sqlalchemy import JSON, DateTime, ForeignKey, Integer, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoPortalCoverageModel(ModelMixin, UserMixin):
    """WebPortal 源码覆盖率报告"""

    __tablename__: str = "apitest_portal_coverage"
    __table_args__ = ({"comment": "接口自动化 WebPortal 覆盖率表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(256), nullable=False, comment="报告名称")
    portal_url: Mapped[str] = mapped_column(String(512), nullable=False, comment="Portal 地址")
    portal_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="jacoco", comment="类型: jacoco/sonar/custom"
    )
    coverage_config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="同步配置")
    summary: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="覆盖率摘要")
    last_sync_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, comment="最近同步")
    remark: Mapped[str | None] = mapped_column(Text, nullable=True, comment="备注")
