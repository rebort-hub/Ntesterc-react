# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoCollectionModel(ModelMixin, UserMixin):
    """场景集合表"""

    __tablename__: str = "apitest_collection"
    __table_args__ = (
        UniqueConstraint("project_id", "code", name="uq_apitest_collection_code"),
        {"comment": "接口自动化场景集合表"},
    )
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    name: Mapped[str] = mapped_column(String(256), nullable=False, comment="集合名称")
    code: Mapped[str] = mapped_column(String(64), nullable=False, comment="集合编码")
    steps: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="步骤JSON")
    mock_config: Mapped[dict | None] = mapped_column(JSON, nullable=True, comment="Mock网关配置JSON")
    case_links: Mapped[list | None] = mapped_column(JSON, nullable=True, comment="关联用例ID列表")
    collection_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="draft", comment="状态: draft/active/archived"
    )
