# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoGlobalConfigModel(ModelMixin, UserMixin):
    """项目全局参数配置表"""

    __tablename__: str = "apitest_global_config"
    __table_args__ = (
        UniqueConstraint("project_id", name="uq_apitest_global_config_project"),
        {"comment": "接口自动化全局参数表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    variables: Mapped[list | dict | None] = mapped_column(JSON, nullable=True, comment="全局变量")
    texts: Mapped[list | dict | None] = mapped_column(JSON, nullable=True, comment="组合文本")
    settings: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="项目扩展设置JSON")
