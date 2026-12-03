# -*- coding: utf-8 -*-
# @author: ntesterc

"""add app automation device agent table

Revision ID: o5p6q7r8s9t0
Revises: n4o5p6q7r8s9
Create Date: 2026-09-17
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "o5p6q7r8s9t0"
down_revision: Union[str, None] = "n4o5p6q7r8s9"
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
        "apptest_device_agent",
        *_mixin_columns(),
        sa.Column("name", sa.String(length=128), nullable=False, comment="Agent名称"),
        sa.Column("host_name", sa.String(length=128), nullable=True, comment="主机名"),
        sa.Column(
            "agent_status",
            sa.String(length=32),
            nullable=False,
            server_default="offline",
            comment="online/offline/busy",
        ),
        sa.Column("os_name", sa.String(length=64), nullable=True, comment="操作系统"),
        sa.Column("agent_version", sa.String(length=32), nullable=True, comment="Agent版本"),
        sa.Column(
            "agent_token",
            sa.String(length=128),
            nullable=False,
            server_default="",
            comment="通信Token",
        ),
        sa.Column("agent_code", sa.String(length=64), nullable=True, comment="实例展示编码"),
        sa.Column("capabilities_json", sa.Text(), nullable=True, comment="能力JSON"),
        sa.Column("metrics_json", sa.Text(), nullable=True, comment="运行指标JSON"),
        sa.Column("project_id", sa.Integer(), nullable=True, comment="所属项目ID"),
        sa.ForeignKeyConstraint(["project_id"], ["apptest_project.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="APP设备云节点Agent表",
    )


def downgrade() -> None:
    op.drop_table("apptest_device_agent")
