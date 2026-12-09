# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoAiWorkspaceDraftModel(ModelMixin, UserMixin):
    """AI 工作台草稿（编排/面板生成的用例与 pytest 脚本）"""

    __tablename__: str = "apitest_ai_workspace_draft"
    __table_args__ = ({"comment": "AI 工作台草稿表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    project_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_project.id", ondelete="CASCADE"),
        nullable=False,
        comment="项目ID",
    )
    draft_type: Mapped[str] = mapped_column(
        String(32), nullable=False, comment="草稿类型: cases | pytest"
    )
    source: Mapped[str] = mapped_column(
        String(32), nullable=False, default="orchestration", comment="来源: orchestration | panel"
    )
    title: Mapped[str] = mapped_column(String(256), nullable=False, comment="标题")
    batch_key: Mapped[str] = mapped_column(String(64), nullable=False, comment="批次标识")
    content: Mapped[dict] = mapped_column(JSON, nullable=False, comment="草稿内容 JSON")
    session_id: Mapped[int | None] = mapped_column(Integer, nullable=True, comment="AI 会话ID")
    draft_status: Mapped[str] = mapped_column(
        String(32), nullable=False, default="pending", comment="状态: pending | adopted | dismissed"
    )
