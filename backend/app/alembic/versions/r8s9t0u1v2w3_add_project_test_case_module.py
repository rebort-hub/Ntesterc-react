# -*- coding: utf-8 -*-
# @author: ntesterc

"""add project test case module tree

Revision ID: r8s9t0u1v2w3
Revises: q7r8s9t0u1v2
Create Date: 2026-09-20
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "r8s9t0u1v2w3"
down_revision: Union[str, None] = "q7r8s9t0u1v2"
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
        "project_test_case_module",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("parent_id", sa.Integer(), nullable=True, comment="父模块ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="模块名称"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0", comment="排序"),
        sa.ForeignKeyConstraint(["project_id"], ["project_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["parent_id"], ["project_test_case_module.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="项目测试用例模块表",
    )

    op.add_column(
        "project_test_case",
        sa.Column("module_id", sa.Integer(), nullable=True, comment="所属模块ID"),
    )
    op.create_foreign_key(
        "fk_project_test_case_module_id",
        "project_test_case",
        "project_test_case_module",
        ["module_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_project_test_case_module_id", "project_test_case", type_="foreignkey")
    op.drop_column("project_test_case", "module_id")
    op.drop_table("project_test_case_module")
