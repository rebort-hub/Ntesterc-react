# @author: ntesterc

from sqlalchemy import JSON, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class ApiAutoRequestVersionModel(ModelMixin, UserMixin):
    """接口定义版本快照表"""

    __tablename__: str = "apitest_request_version"
    __table_args__ = ({"comment": "接口定义版本快照表"},)
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    request_id: Mapped[int] = mapped_column(
        Integer,
        ForeignKey("apitest_request.id", ondelete="CASCADE"),
        nullable=False,
        comment="接口ID",
    )
    version_tag: Mapped[str | None] = mapped_column(String(64), nullable=True, comment="版本标签")
    snapshot: Mapped[dict] = mapped_column(JSON, nullable=False, comment="接口快照JSON")
