# -*- coding: utf-8 -*-
# @author: ntesterc

"""add ui automation tables

Revision ID: c3d4e5f6a7b8
Revises: b2c3d4e5f6a7
Create Date: 2026-07-04
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "c3d4e5f6a7b8"
down_revision: Union[str, None] = "b2c3d4e5f6a7"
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
        "ui_automation_project",
        *_mixin_columns(),
        sa.Column("name", sa.String(length=128), nullable=False, comment="项目名称"),
        sa.Column("code", sa.String(length=64), nullable=False, comment="项目编码"),
        sa.Column("owner_id", sa.Integer(), nullable=True, comment="负责人ID"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0", comment="排序"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code", name="uq_ui_automation_project_code"),
        comment="UI项目表",
    )

    op.create_table(
        "ui_automation_case",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="用例名称"),
        sa.Column("code", sa.String(length=64), nullable=False, comment="用例编码"),
        sa.Column("browser_type", sa.String(length=32), nullable=False, server_default="chromium", comment="浏览器类型"),
        sa.Column("case_status", sa.String(length=32), nullable=False, server_default="draft", comment="用例状态"),
        sa.Column("base_url", sa.String(length=1024), nullable=True, comment="基础URL"),
        sa.Column("steps_json", sa.Text(), nullable=True, comment="步骤JSON"),
        sa.ForeignKeyConstraint(["project_id"], ["ui_automation_project.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "code", name="uq_ui_automation_case_code"),
        comment="UI用例表",
    )

    op.create_table(
        "ui_automation_agent",
        *_mixin_columns(),
        sa.Column("name", sa.String(length=128), nullable=False, comment="Agent名称"),
        sa.Column("agent_key", sa.String(length=64), nullable=False, comment="Agent唯一标识"),
        sa.Column("host_name", sa.String(length=128), nullable=True, comment="主机名"),
        sa.Column("agent_version", sa.String(length=32), nullable=True, comment="Agent版本"),
        sa.Column("browser_type", sa.String(length=32), nullable=False, server_default="chromium", comment="浏览器类型"),
        sa.Column("agent_status", sa.String(length=32), nullable=False, server_default="offline", comment="Agent状态"),
        sa.Column("agent_token", sa.String(length=128), nullable=False, server_default="", comment="通信Token"),
        sa.Column("concurrency", sa.Integer(), nullable=False, server_default="1", comment="最大并发"),
        sa.Column("labels_json", sa.Text(), nullable=True, comment="标签JSON"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("agent_key", name="uq_ui_automation_agent_key"),
        comment="测试Agent表",
    )

    op.create_table(
        "ui_automation_job",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="任务名称"),
        sa.Column("job_status", sa.String(length=32), nullable=False, server_default="pending", comment="任务状态"),
        sa.Column("case_id", sa.Integer(), nullable=True, comment="用例ID"),
        sa.Column("agent_id", sa.Integer(), nullable=True, comment="AgentID"),
        sa.Column("result_summary", sa.Text(), nullable=True, comment="结果摘要JSON"),
        sa.ForeignKeyConstraint(["project_id"], ["ui_automation_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["case_id"], ["ui_automation_case.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["agent_id"], ["ui_automation_agent.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="UI执行任务表",
    )

    op.create_table(
        "ui_automation_report",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("title", sa.String(length=256), nullable=False, comment="报告标题"),
        sa.Column("report_type", sa.String(length=32), nullable=False, server_default="job", comment="报告类型"),
        sa.Column("report_status", sa.String(length=32), nullable=False, server_default="draft", comment="报告状态"),
        sa.Column("job_id", sa.Integer(), nullable=True, comment="任务ID"),
        sa.ForeignKeyConstraint(["project_id"], ["ui_automation_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["job_id"], ["ui_automation_job.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="UI测试报告表",
    )

    op.create_table(
        "ui_automation_recorder_session",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("session_key", sa.String(length=64), nullable=False, comment="会话Key"),
        sa.Column("recorder_token", sa.String(length=128), nullable=False, comment="推送令牌"),
        sa.Column("session_status", sa.String(length=32), nullable=False, server_default="active", comment="会话状态"),
        sa.Column("expires_at", sa.DateTime(), nullable=True, comment="过期时间"),
        sa.Column("step_count", sa.Integer(), nullable=False, server_default="0", comment="步骤数"),
        sa.Column("session_meta", sa.Text(), nullable=True, comment="扩展元数据JSON"),
        sa.ForeignKeyConstraint(["project_id"], ["ui_automation_project.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("session_key", name="uq_ui_automation_recorder_session_key"),
        comment="UI自动化录制会话表",
    )

    op.create_table(
        "ui_automation_recorder_step",
        *_mixin_columns(),
        sa.Column("session_id", sa.Integer(), nullable=False, comment="会话ID"),
        sa.Column("step_order", sa.Integer(), nullable=False, server_default="0", comment="步骤序号"),
        sa.Column("action", sa.String(length=32), nullable=False, server_default="click", comment="操作类型"),
        sa.Column("selector_json", sa.Text(), nullable=True, comment="定位器JSON"),
        sa.Column("value", sa.Text(), nullable=True, comment="输入值或断言内容"),
        sa.Column("page_url", sa.String(length=4000), nullable=True, comment="页面URL"),
        sa.Column("screenshot_url", sa.String(length=1024), nullable=True, comment="截图URL"),
        sa.Column("recorded_at", sa.DateTime(), nullable=True, comment="录制时间"),
        sa.Column("step_meta", sa.Text(), nullable=True, comment="扩展元数据JSON"),
        sa.ForeignKeyConstraint(["session_id"], ["ui_automation_recorder_session.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        comment="UI自动化录制步骤表",
    )


def downgrade() -> None:
    op.drop_table("ui_automation_recorder_step")
    op.drop_table("ui_automation_recorder_session")
    op.drop_table("ui_automation_report")
    op.drop_table("ui_automation_job")
    op.drop_table("ui_automation_agent")
    op.drop_table("ui_automation_case")
    op.drop_table("ui_automation_project")
