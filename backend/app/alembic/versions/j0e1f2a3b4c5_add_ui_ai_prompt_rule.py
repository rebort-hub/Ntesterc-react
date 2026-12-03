# -*- coding: utf-8 -*-
# @author: ntesterc

"""add ui automation ai prompt rule table

Revision ID: j0e1f2a3b4c5
Revises: i9d0e1f2a3b4
Create Date: 2026-09-08
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "j0e1f2a3b4c5"
down_revision: Union[str, None] = "i9d0e1f2a3b4"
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
        "uitest_ai_prompt_rule",
        *_mixin_columns(),
        sa.Column("rule_type", sa.String(length=32), nullable=False, comment="variable | template"),
        sa.Column("rule_key", sa.String(length=128), nullable=False, comment="变量名或模板ID"),
        sa.Column("title", sa.String(length=256), nullable=False, server_default="", comment="标题"),
        sa.Column("content", sa.Text(), nullable=False, comment="正文或说明"),
        sa.Column("variables_json", sa.JSON(), nullable=True, comment="模板变量列表"),
        sa.Column("category", sa.String(length=64), nullable=True, comment="分类"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0", comment="排序"),
        sa.Column("is_builtin", sa.Boolean(), nullable=False, server_default=sa.false(), comment="是否内置"),
        sa.UniqueConstraint("rule_type", "rule_key", name="uq_ui_ai_prompt_rule_type_key"),
        sa.PrimaryKeyConstraint("id"),
        comment="UI AI 提示词规则表",
    )


def downgrade() -> None:
    op.drop_table("uitest_ai_prompt_rule")
