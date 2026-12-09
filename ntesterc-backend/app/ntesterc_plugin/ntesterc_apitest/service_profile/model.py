# @author: ntesterc

from sqlalchemy import ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoServiceProfileModel(ModelMixin, UserMixin):
    """服务环境配置（DB/Redis 等，凭据加密）"""

    __tablename__: str = "apitest_service_profile"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apitest_service_profile_code"),
        {"comment": "接口自动化服务环境配置表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="配置名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="配置编码")
    profile_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="mysql", comment="mysql/postgres/redis/sqlite"
    )
    config_encrypted: Mapped[str | None] = mapped_column(Text, nullable=True, comment="加密后的连接配置JSON")
    profile_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="active", comment="active/disabled"
    )
    remark: Mapped[str | None] = mapped_column(Text, nullable=True, comment="备注")
