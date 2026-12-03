# -*- coding: utf-8 -*-
# @author: ntesterc

"""add case generation tables

Revision ID: s9t0u1v2w3x4
Revises: r8s9t0u1v2w3
Create Date: 2026-09-20
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "s9t0u1v2w3x4"
down_revision: Union[str, None] = "r8s9t0u1v2w3"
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
        "case_generation_task",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("requirement_id", sa.Integer(), nullable=True, comment="关联需求ID"),
        sa.Column("module_id", sa.Integer(), nullable=True, comment="采纳目标模块ID"),
        sa.Column("title", sa.String(length=256), nullable=False, comment="任务标题"),
        sa.Column("test_type", sa.String(length=32), nullable=False, server_default="web", comment="测试类型"),
        sa.Column("source_type", sa.String(length=32), nullable=False, server_default="text", comment="来源类型"),
        sa.Column("source_text", sa.Text(), nullable=True, comment="需求文本"),
        sa.Column("source_file_name", sa.String(length=256), nullable=True, comment="源文件名"),
        sa.Column("source_file_path", sa.String(length=512), nullable=True, comment="源文件路径"),
        sa.Column("task_status", sa.String(length=32), nullable=False, server_default="pending", comment="任务状态"),
        sa.Column("error_message", sa.Text(), nullable=True, comment="失败原因"),
        sa.Column("llm_model", sa.String(length=128), nullable=True, comment="使用的模型"),
        sa.Column("case_count", sa.Integer(), nullable=False, server_default="0", comment="生成用例数"),
        sa.Column("adopted_count", sa.Integer(), nullable=False, server_default="0", comment="已采纳数"),
        sa.ForeignKeyConstraint(["project_id"], ["project_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["requirement_id"], ["project_requirement.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["module_id"], ["project_test_case_module.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="用例生成任务表",
    )

    op.create_table(
        "case_generation_draft",
        *_mixin_columns(),
        sa.Column("task_id", sa.Integer(), nullable=False, comment="任务ID"),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("title", sa.String(length=256), nullable=False, comment="用例标题"),
        sa.Column("code_suggestion", sa.String(length=64), nullable=True, comment="建议编码"),
        sa.Column("priority", sa.String(length=16), nullable=False, server_default="P2", comment="优先级"),
        sa.Column("category", sa.String(length=32), nullable=False, server_default="positive", comment="用例类别"),
        sa.Column("test_type", sa.String(length=32), nullable=False, server_default="web", comment="测试类型"),
        sa.Column("preconditions", sa.JSON(), nullable=True, comment="前置条件JSON"),
        sa.Column("steps", sa.JSON(), nullable=True, comment="步骤JSON"),
        sa.Column("expected_result", sa.Text(), nullable=True, comment="预期结果"),
        sa.Column("tags", sa.JSON(), nullable=True, comment="标签JSON"),
        sa.Column("content", sa.JSON(), nullable=True, comment="完整内容JSON"),
        sa.Column("draft_status", sa.String(length=32), nullable=False, server_default="pending", comment="草稿状态"),
        sa.Column("adopted_case_id", sa.Integer(), nullable=True, comment="采纳后的项目用例ID"),
        sa.ForeignKeyConstraint(["task_id"], ["case_generation_task.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["project_id"], ["project_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["adopted_case_id"], ["project_test_case.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="用例生成草稿表",
    )


def downgrade() -> None:
    op.drop_table("case_generation_draft")
    op.drop_table("case_generation_task")
