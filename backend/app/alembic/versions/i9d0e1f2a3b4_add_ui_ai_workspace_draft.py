# -*- coding: utf-8 -*-
# @author: ntesterc

"""add ui automation ai workspace draft table

Revision ID: i9d0e1f2a3b4
Revises: h8c9d0e1f2a3
Create Date: 2026-09-08
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "i9d0e1f2a3b4"
down_revision: Union[str, None] = "h8c9d0e1f2a3"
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
        "uitest_ai_workspace_draft",
        *_mixin_columns(),
        sa.Column(
            "project_id",
            sa.Integer(),
            sa.ForeignKey("uitest_project.id", ondelete="CASCADE"),
            nullable=False,
            comment="项目ID",
        ),
        sa.Column("draft_type", sa.String(length=32), nullable=False, comment="plan | spec | flow"),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="orchestration", comment="来源"),
        sa.Column("title", sa.String(length=256), nullable=False, comment="标题"),
        sa.Column("batch_key", sa.String(length=64), nullable=False, comment="批次标识"),
        sa.Column("content", sa.JSON(), nullable=False, comment="草稿内容 JSON"),
        sa.Column("session_id", sa.Integer(), nullable=True, comment="AI 会话ID"),
        sa.Column(
            "draft_status",
            sa.String(length=32),
            nullable=False,
            server_default="pending",
            comment="pending | adopted | dismissed",
        ),
        sa.PrimaryKeyConstraint("id"),
        comment="UI AI 工作台草稿表",
    )
    op.create_index(
        "ix_ui_ai_workspace_draft_project_status",
        "uitest_ai_workspace_draft",
        ["project_id", "draft_status", "draft_type"],
    )


def downgrade() -> None:
    op.drop_index("ix_ui_ai_workspace_draft_project_status", table_name="uitest_ai_workspace_draft")
    op.drop_table("uitest_ai_workspace_draft")
