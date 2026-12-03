# -*- coding: utf-8 -*-
# @author: ntesterc

"""add app automation case suite and flow fields

Revision ID: n4o5p6q7r8s9
Revises: m3n4o5p6q7r8
Create Date: 2026-09-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "n4o5p6q7r8s9"
down_revision: Union[str, None] = "m3n4o5p6q7r8"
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
        "apptest_case_suite",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("parent_id", sa.Integer(), nullable=True, comment="父用例集ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="用例集名称"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0", comment="排序"),
        sa.ForeignKeyConstraint(["project_id"], ["apptest_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["parent_id"], ["apptest_case_suite.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="APP用例集表",
    )

    op.add_column(
        "apptest_case",
        sa.Column("suite_id", sa.Integer(), nullable=True, comment="用例集ID"),
    )
    op.add_column(
        "apptest_case",
        sa.Column("flow_data", sa.Text(), nullable=True, comment="编排流程JSON"),
    )
    op.create_foreign_key(
        "fk_apptest_case_suite_id",
        "apptest_case",
        "apptest_case_suite",
        ["suite_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_apptest_case_suite_id", "apptest_case", type_="foreignkey")
    op.drop_column("apptest_case", "flow_data")
    op.drop_column("apptest_case", "suite_id")
    op.drop_table("apptest_case_suite")
