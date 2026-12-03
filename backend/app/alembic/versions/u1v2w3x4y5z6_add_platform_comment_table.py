# -*- coding: utf-8 -*-
# @author: ntesterc

"""add platform comment table

Revision ID: u1v2w3x4y5z6
Revises: t0u1v2w3x4y5
Create Date: 2026-10-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "u1v2w3x4y5z6"
down_revision: Union[str, None] = "t0u1v2w3x4y5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def _mixin_columns() -> list[sa.Column]:
    return [
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False, comment="主键ID"),
        sa.Column("uuid", sa.String(length=64), nullable=False, comment="UUID"),
        sa.Column("status", sa.String(length=10), nullable=False, server_default="0", comment="状态"),
        sa.Column("description", sa.Text(), nullable=True, comment="描述"),
        sa.Column("created_time", sa.DateTime(), nullable=False, comment="创建时间"),
        sa.Column("updated_time", sa.DateTime(), nullable=False, comment="更新时间"),
        sa.Column("is_deleted", sa.Boolean(), nullable=False, server_default=sa.false(), comment="是否删除"),
        sa.Column("deleted_time", sa.DateTime(), nullable=True, comment="删除时间"),
        sa.Column("created_id", sa.Integer(), nullable=True, comment="创建人ID"),
        sa.Column("updated_id", sa.Integer(), nullable=True, comment="更新人ID"),
        sa.Column("deleted_id", sa.Integer(), nullable=True, comment="删除人ID"),
    ]


def upgrade() -> None:
    op.create_table(
        "sys_comment",
        *_mixin_columns(),
        sa.Column("entity_type", sa.String(length=64), nullable=False, comment="业务实体类型"),
        sa.Column("entity_id", sa.Integer(), nullable=False, comment="业务实体主键ID"),
        sa.Column("parent_id", sa.Integer(), nullable=True, comment="父评论ID"),
        sa.Column("root_id", sa.Integer(), nullable=True, comment="根评论ID"),
        sa.Column("content", sa.Text(), nullable=False, comment="评论内容(HTML)"),
        sa.Column("attachments", sa.JSON(), nullable=True, comment="附件列表JSON"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("uuid"),
        comment="平台通用评论表",
    )
    op.create_index("ix_sys_comment_entity", "sys_comment", ["entity_type", "entity_id"])
    op.create_index("ix_sys_comment_parent_id", "sys_comment", ["parent_id"])
    op.create_index("ix_sys_comment_entity_type", "sys_comment", ["entity_type"])
    op.create_index("ix_sys_comment_entity_id", "sys_comment", ["entity_id"])


def downgrade() -> None:
    op.drop_index("ix_sys_comment_entity_id", table_name="sys_comment")
    op.drop_index("ix_sys_comment_entity_type", table_name="sys_comment")
    op.drop_index("ix_sys_comment_parent_id", table_name="sys_comment")
    op.drop_index("ix_sys_comment_entity", table_name="sys_comment")
    op.drop_table("sys_comment")
