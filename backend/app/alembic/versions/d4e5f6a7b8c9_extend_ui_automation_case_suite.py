# -*- coding: utf-8 -*-
# @author: ntesterc

"""extend ui automation case suite and flow fields

Revision ID: d4e5f6a7b8c9
Revises: c3d4e5f6a7b8
Create Date: 2026-07-08
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "d4e5f6a7b8c9"
down_revision: Union[str, None] = "c3d4e5f6a7b8"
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
        "ui_automation_case_suite",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("parent_id", sa.Integer(), nullable=True, comment="父用例集ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="用例集名称"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0", comment="排序"),
        sa.ForeignKeyConstraint(["project_id"], ["ui_automation_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["parent_id"], ["ui_automation_case_suite.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="UI用例集表",
    )

    op.add_column(
        "ui_automation_case",
        sa.Column("suite_id", sa.Integer(), nullable=True, comment="用例集ID"),
    )
    op.add_column(
        "ui_automation_case",
        sa.Column("priority", sa.String(length=8), nullable=False, server_default="P2", comment="优先级"),
    )
    op.add_column(
        "ui_automation_case",
        sa.Column("case_type", sa.String(length=32), nullable=False, server_default="ui", comment="用例类型"),
    )
    op.add_column(
        "ui_automation_case",
        sa.Column("flow_data", sa.Text(), nullable=True, comment="编排流程JSON"),
    )
    op.add_column(
        "ui_automation_case",
        sa.Column("tags_json", sa.Text(), nullable=True, comment="标签JSON"),
    )
    op.add_column(
        "ui_automation_case",
        sa.Column("is_recycled", sa.Boolean(), nullable=False, server_default=sa.false(), comment="是否在回收站"),
    )
    op.create_foreign_key(
        "fk_ui_automation_case_suite_id",
        "ui_automation_case",
        "ui_automation_case_suite",
        ["suite_id"],
        ["id"],
        ondelete="SET NULL",
    )


def downgrade() -> None:
    op.drop_constraint("fk_ui_automation_case_suite_id", "ui_automation_case", type_="foreignkey")
    op.drop_column("ui_automation_case", "is_recycled")
    op.drop_column("ui_automation_case", "tags_json")
    op.drop_column("ui_automation_case", "flow_data")
    op.drop_column("ui_automation_case", "case_type")
    op.drop_column("ui_automation_case", "priority")
    op.drop_column("ui_automation_case", "suite_id")
    op.drop_table("ui_automation_case_suite")
