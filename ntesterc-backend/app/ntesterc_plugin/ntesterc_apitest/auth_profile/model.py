# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoAuthProfileModel(ModelMixin, UserMixin):
    """鉴权配置表"""

    __tablename__: str = "apitest_auth_profile"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apitest_auth_profile_code"),
        {"comment": "接口自动化鉴权配置表"},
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
    auth_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="none", comment="鉴权类型"
    )
    config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="鉴权参数JSON")
    remark: Mapped[str | None] = mapped_column(Text, nullable=True, comment="备注")
