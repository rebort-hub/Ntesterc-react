# -*- coding: utf-8 -*-
# @author: ntesterc

"""add app automation recorder tables

Revision ID: p6q7r8s9t0u1
Revises: o5p6q7r8s9t0
Create Date: 2026-09-17
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "p6q7r8s9t0u1"
down_revision: Union[str, None] = "o5p6q7r8s9t0"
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
        "apptest_recorder_session",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("session_key", sa.String(length=64), nullable=False, comment="会话Key"),
        sa.Column("recorder_token", sa.String(length=128), nullable=False, comment="推送令牌"),
        sa.Column(
            "session_status",
            sa.String(length=32),
            nullable=False,
            server_default="active",
            comment="状态: active/closed/expired",
        ),
        sa.Column("expires_at", sa.DateTime(), nullable=True, comment="过期时间"),
        sa.Column("step_count", sa.Integer(), nullable=False, server_default="0", comment="步骤数"),
        sa.Column("session_meta", sa.Text(), nullable=True, comment="扩展元数据JSON"),
        sa.ForeignKeyConstraint(["project_id"], ["apptest_project.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("session_key", name="uq_apptest_recorder_session_key"),
        comment="APP自动化录制会话表",
    )
    op.create_table(
        "apptest_recorder_step",
        *_mixin_columns(),
        sa.Column("session_id", sa.Integer(), nullable=False, comment="会话ID"),
        sa.Column("step_order", sa.Integer(), nullable=False, server_default="0", comment="步骤序号"),
        sa.Column("action", sa.String(length=32), nullable=False, server_default="tap", comment="操作类型"),
        sa.Column("locator_json", sa.Text(), nullable=True, comment="定位器JSON"),
        sa.Column("value", sa.Text(), nullable=True, comment="输入值或扩展内容"),
        sa.Column("package_name", sa.String(length=256), nullable=True, comment="关联包名"),
        sa.Column("screenshot_url", sa.String(length=1024), nullable=True, comment="截图URL"),
        sa.Column("recorded_at", sa.DateTime(), nullable=True, comment="录制时间"),
        sa.Column("step_meta", sa.Text(), nullable=True, comment="扩展元数据JSON"),
        sa.ForeignKeyConstraint(["session_id"], ["apptest_recorder_session.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        comment="APP自动化录制步骤表",
    )


def downgrade() -> None:
    op.drop_table("apptest_recorder_step")
    op.drop_table("apptest_recorder_session")
