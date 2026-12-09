# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoRunLogModel(ModelMixin, UserMixin):
    """接口自动化执行记录表"""

    __tablename__: str = "apitest_run_log"
    __table_args__ = ({"comment": "接口自动化执行记录表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    environment_id: Mapped[int | None] = mapped_column(
        Integer,
        ForeignKey("apitest_environment.id", ondelete="SET NULL"),
        nullable=True,
        comment="环境ID",
    )
    run_type: Mapped[str] = mapped_column(
        String(32), nullable=False, comment="执行类型: request/collection/test_case/preview"
    )
    target_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="目标ID")
    target_name: Mapped[str | None] = mapped_column(String(256), nullable=True, comment="目标名称")
    run_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="running", comment="状态: running/passed/failed/error"
    )
    duration_ms: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="耗时毫秒")
    request_snapshot: Mapped[dict | list | None] = mapped_column(JSON, nullable=True, comment="请求快照")
    response_snapshot: Mapped[dict | list | None] = mapped_column(JSON, nullable=True, comment="响应快照")
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True, comment="错误信息")
