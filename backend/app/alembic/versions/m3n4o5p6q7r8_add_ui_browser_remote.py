# -*- coding: utf-8 -*-
# @author: ntesterc

"""add ui automation browser remote table

Revision ID: m3n4o5p6q7r8
Revises: l2m3n4o5p6q7
Create Date: 2026-09-15
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "m3n4o5p6q7r8"
down_revision: Union[str, None] = "l2m3n4o5p6q7"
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
        "uitest_browser_remote",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=True, comment="项目ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="名称"),
        sa.Column("endpoint_url", sa.String(length=1024), nullable=False, comment="连接地址"),
        sa.Column("endpoint_kind", sa.String(length=32), nullable=False, server_default="cdp", comment="类型"),
        sa.Column("is_active", sa.Boolean(), nullable=False, server_default=sa.true(), comment="是否启用"),
        sa.Column("last_check_status", sa.String(length=32), nullable=True, comment="最近检测状态"),
        sa.Column("last_check_message", sa.Text(), nullable=True, comment="最近检测信息"),
        sa.ForeignKeyConstraint(["project_id"], ["uitest_project.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="UI自动化远程浏览器表",
    )


def downgrade() -> None:
    op.drop_table("uitest_browser_remote")
