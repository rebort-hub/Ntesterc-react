# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoExtensionActionModel(ModelMixin, UserMixin):
    """项目级扩展动作"""

    __tablename__: str = "apitest_extension_action"
    __table_args__ = (
        UniqueConstraint("project_id", "name", name="uq_apitest_extension_action_name"),
        {"comment": "接口自动化扩展动作表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(128), nullable=False, comment="动作名称")
    action_type: Mapped[str] = mapped_column(
        String(32), nullable=False, default="python", comment="python|http_template"
    )
    script: Mapped[str | None] = mapped_column(Text, nullable=True, comment="Python 脚本")
    config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="HTTP 模板等配置")
    description: Mapped[str | None] = mapped_column(Text, nullable=True, comment="描述")
    action_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="active", comment="active/disabled"
    )
