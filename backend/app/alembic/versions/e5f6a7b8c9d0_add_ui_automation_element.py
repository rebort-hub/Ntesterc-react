# -*- coding: utf-8 -*-
# @author: ntesterc

"""add ui automation element tables

Revision ID: e5f6a7b8c9d0
Revises: d4e5f6a7b8c9
Create Date: 2026-07-08
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "e5f6a7b8c9d0"
down_revision: Union[str, None] = "d4e5f6a7b8c9"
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
        "ui_automation_element_page",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("parent_id", sa.Integer(), nullable=True, comment="父页面ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="页面名称"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0", comment="排序"),
        sa.ForeignKeyConstraint(["project_id"], ["ui_automation_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["parent_id"], ["ui_automation_element_page.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="UI元素页面目录表",
    )

    op.create_table(
        "ui_automation_element",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("page_id", sa.Integer(), nullable=True, comment="所属页面ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="元素名称"),
        sa.Column("page_name", sa.String(length=128), nullable=True, comment="所属页面名称"),
        sa.Column("locator_strategy", sa.String(length=32), nullable=False, server_default="css", comment="定位策略"),
        sa.Column("locator_value", sa.Text(), nullable=True, comment="定位值"),
        sa.Column("element_type", sa.String(length=64), nullable=False, server_default="input", comment="元素类型"),
        sa.Column("element_status", sa.String(length=16), nullable=False, server_default="enabled", comment="enabled/disabled"),
        sa.Column("tags_json", sa.Text(), nullable=True, comment="标签JSON"),
        sa.Column("is_recycled", sa.Boolean(), nullable=False, server_default=sa.false(), comment="是否在回收站"),
        sa.ForeignKeyConstraint(["project_id"], ["ui_automation_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["page_id"], ["ui_automation_element_page.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="UI元素库表",
    )


def downgrade() -> None:
    op.drop_table("ui_automation_element")
    op.drop_table("ui_automation_element_page")
