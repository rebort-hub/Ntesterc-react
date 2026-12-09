# @author: ntesterc

from sqlalchemy import Index, Integer, String, Text
from sqlalchemy.dialects.mysql import JSON as MySQLJSON
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.types import JSON
from app.ntesterc_common.ntesterc_enums import PermissionFilterStrategy
from app.ntesterc_core.ntesterc_base_model import ModelMixin, UserMixin


class CommentModel(ModelMixin, UserMixin):
    """评论表"""

    __tablename__: str = "sys_comment"
    __table_args__ = (
        Index("ix_sys_comment_entity", "entity_type", "entity_id"),
        Index("ix_sys_comment_parent_id", "parent_id"),
        {"comment": "平台通用评论表"},
    )
    # 评论为协作线程：列表可见性由业务页权限控制，不做 created_id 数据范围裁剪
    __permission_strategy__: PermissionFilterStrategy = PermissionFilterStrategy.DATA_SCOPE
    __loader_options__: list[str] = ["created_by", "updated_by", "deleted_by"]

    entity_type: Mapped[str] = mapped_column(
        String(64),
        nullable=False,
        comment="业务实体类型，如 defect / requirement / test_case",
        index=True,
    )
    entity_id: Mapped[int] = mapped_column(
        Integer, nullable=False, comment="业务实体主键ID", index=True
    )
    parent_id: Mapped[int | None] = mapped_column(
        Integer, nullable=True, comment="父评论ID（回复时指向被回复评论）"
    )
    root_id: Mapped[int | None] = mapped_column(
        Integer, nullable=True, comment="根评论ID（楼中楼归并）"
    )
    content: Mapped[str] = mapped_column(Text, nullable=False, comment="评论内容(HTML)")
    attachments: Mapped[list | None] = mapped_column(
        JSON().with_variant(MySQLJSON(), "mysql"),
        nullable=True,
        comment="附件列表JSON",
    )
