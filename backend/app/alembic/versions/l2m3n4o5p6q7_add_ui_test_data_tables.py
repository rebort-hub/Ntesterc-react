# -*- coding: utf-8 -*-
# @author: ntesterc

"""add ui automation test data tables

Revision ID: l2m3n4o5p6q7
Revises: k1f2a3b4c5d6
Create Date: 2026-09-09
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "l2m3n4o5p6q7"
down_revision: Union[str, None] = "k1f2a3b4c5d6"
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
        "uitest_test_dataset",
        *_mixin_columns(),
        sa.Column(
            "project_id",
            sa.Integer(),
            sa.ForeignKey("uitest_project.id", ondelete="CASCADE"),
            nullable=False,
            comment="项目ID",
        ),
        sa.Column("name", sa.String(length=128), nullable=False, comment="数据集名称"),
        sa.Column("fields_schema", sa.Text(), nullable=True, comment="字段定义 JSON"),
        sa.Column("records_json", sa.Text(), nullable=True, comment="数据行 JSON"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_ui_test_dataset_project",
        "uitest_test_dataset",
        ["project_id"],
    )

    op.create_table(
        "uitest_test_param",
        *_mixin_columns(),
        sa.Column(
            "project_id",
            sa.Integer(),
            sa.ForeignKey("uitest_project.id", ondelete="CASCADE"),
            nullable=False,
            comment="项目ID",
        ),
        sa.Column("name", sa.String(length=128), nullable=False, comment="参数名"),
        sa.Column("param_type", sa.String(length=32), nullable=False, server_default="string", comment="参数类型"),
        sa.Column("default_value", sa.Text(), nullable=True, comment="默认值"),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="custom", comment="来源"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_ui_test_param_project",
        "uitest_test_param",
        ["project_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_ui_test_param_project", table_name="uitest_test_param")
    op.drop_table("uitest_test_param")
    op.drop_index("ix_ui_test_dataset_project", table_name="uitest_test_dataset")
    op.drop_table("uitest_test_dataset")
