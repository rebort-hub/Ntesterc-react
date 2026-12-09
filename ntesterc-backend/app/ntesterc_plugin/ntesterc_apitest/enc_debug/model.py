# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoEncDebugModel(ModelMixin, UserMixin):
    """加密接口调通配置表"""

    __tablename__: str = "apitest_enc_debug"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apitest_enc_debug_code"),
        {"comment": "接口自动化加密调通表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(256), nullable=False, comment="接口名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="接口编码")
    module_key: Mapped[str] = mapped_column(String(64), nullable=False, default="other", comment="模块Key")
    enc_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending", comment="调通状态"
    )
    interface_config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="接口配置JSON")
    remark: Mapped[str | None] = mapped_column(Text, nullable=True, comment="备注")
