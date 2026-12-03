# -*- coding: utf-8 -*-
# @author: ntesterc

"""add app automation tables

Revision ID: a1b2c3d4e5f6
Revises: f8a2c1d4e6b7
Create Date: 2026-07-03
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "a1b2c3d4e5f6"
down_revision: Union[str, None] = "f8a2c1d4e6b7"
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
        "app_automation_project",
        *_mixin_columns(),
        sa.Column("name", sa.String(length=128), nullable=False, comment="项目名称"),
        sa.Column("code", sa.String(length=64), nullable=False, comment="项目编码"),
        sa.Column("owner_id", sa.Integer(), nullable=True, comment="负责人ID"),
        sa.Column("sort_order", sa.Integer(), nullable=False, server_default="0", comment="排序"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("code", name="uq_app_automation_project_code"),
        comment="APP项目表",
    )

    op.create_table(
        "app_automation_device",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="设备名称"),
        sa.Column("code", sa.String(length=64), nullable=False, comment="设备编码"),
        sa.Column("platform", sa.String(length=32), nullable=False, server_default="android", comment="平台"),
        sa.Column("device_kind", sa.String(length=32), nullable=False, server_default="real", comment="设备类型"),
        sa.Column("udid", sa.String(length=128), nullable=False, comment="UDID"),
        sa.Column("device_name", sa.String(length=128), nullable=True, comment="系统设备名"),
        sa.Column("host", sa.String(length=64), nullable=False, server_default="127.0.0.1", comment="主机"),
        sa.Column("port", sa.Integer(), nullable=True, comment="端口"),
        sa.Column("wda_port", sa.Integer(), nullable=True, comment="WDA端口"),
        sa.Column("os_version", sa.String(length=64), nullable=True, comment="系统版本"),
        sa.Column("connection_status", sa.String(length=32), nullable=False, server_default="offline", comment="连接状态"),
        sa.Column("session_task_id", sa.String(length=64), nullable=True, comment="占用任务"),
        sa.Column("last_seen_at", sa.DateTime(), nullable=True, comment="最近在线"),
        sa.Column("extra_config", sa.Text(), nullable=True, comment="扩展配置"),
        sa.Column("device_status", sa.String(length=32), nullable=False, server_default="active", comment="业务状态"),
        sa.ForeignKeyConstraint(["project_id"], ["app_automation_project.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "code", name="uq_app_automation_device_code"),
        comment="APP自动化设备表",
    )

    op.create_table(
        "app_automation_case",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="用例名称"),
        sa.Column("code", sa.String(length=64), nullable=False, comment="用例编码"),
        sa.Column("platform", sa.String(length=32), nullable=False, server_default="android", comment="平台"),
        sa.Column("case_status", sa.String(length=32), nullable=False, server_default="draft", comment="用例状态"),
        sa.Column("package_name", sa.String(length=256), nullable=True, comment="包名"),
        sa.Column("steps_json", sa.Text(), nullable=True, comment="步骤JSON"),
        sa.ForeignKeyConstraint(["project_id"], ["app_automation_project.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "code", name="uq_app_automation_case_code"),
        comment="APP用例表",
    )

    op.create_table(
        "app_automation_execution",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="执行名称"),
        sa.Column("run_status", sa.String(length=32), nullable=False, server_default="pending", comment="执行状态"),
        sa.Column("platform", sa.String(length=32), nullable=False, server_default="android", comment="平台"),
        sa.Column("device_id", sa.Integer(), nullable=True, comment="设备ID"),
        sa.Column("case_id", sa.Integer(), nullable=True, comment="用例ID"),
        sa.Column("progress", sa.Integer(), nullable=False, server_default="0", comment="进度"),
        sa.Column("result_summary", sa.Text(), nullable=True, comment="结果摘要"),
        sa.Column("started_at", sa.DateTime(), nullable=True, comment="开始时间"),
        sa.Column("finished_at", sa.DateTime(), nullable=True, comment="结束时间"),
        sa.ForeignKeyConstraint(["project_id"], ["app_automation_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["device_id"], ["app_automation_device.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["case_id"], ["app_automation_case.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        comment="执行记录表",
    )

    op.create_table(
        "app_automation_monkey_task",
        *_mixin_columns(),
        sa.Column("project_id", sa.Integer(), nullable=False, comment="项目ID"),
        sa.Column("name", sa.String(length=128), nullable=False, comment="任务名称"),
        sa.Column("code", sa.String(length=64), nullable=False, comment="任务编码"),
        sa.Column("platform", sa.String(length=32), nullable=False, server_default="android", comment="平台"),
        sa.Column("device_id", sa.Integer(), nullable=True, comment="设备ID"),
        sa.Column("package_name", sa.String(length=256), nullable=False, comment="包名"),
        sa.Column("event_count", sa.Integer(), nullable=False, server_default="1000", comment="事件数"),
        sa.Column("throttle_ms", sa.Integer(), nullable=False, server_default="300", comment="间隔ms"),
        sa.Column("seed", sa.Integer(), nullable=True, comment="随机种子"),
        sa.Column("task_status", sa.String(length=32), nullable=False, server_default="draft", comment="任务状态"),
        sa.Column("progress", sa.Integer(), nullable=False, server_default="0", comment="进度"),
        sa.Column("result_summary", sa.Text(), nullable=True, comment="结果摘要"),
        sa.Column("started_at", sa.DateTime(), nullable=True, comment="开始时间"),
        sa.Column("finished_at", sa.DateTime(), nullable=True, comment="结束时间"),
        sa.ForeignKeyConstraint(["project_id"], ["app_automation_project.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["device_id"], ["app_automation_device.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("project_id", "code", name="uq_app_automation_monkey_task_code"),
        comment="APP Monkey测试任务表",
    )

    for table, extra in [
        (
            "app_automation_performance",
            [
                sa.Column("name", sa.String(length=128), nullable=False),
                sa.Column("platform", sa.String(length=32), nullable=False, server_default="android"),
                sa.Column("device_id", sa.Integer(), nullable=True),
                sa.Column("session_status", sa.String(length=32), nullable=False, server_default="draft"),
            ],
        ),
        (
            "app_automation_network_capture",
            [
                sa.Column("name", sa.String(length=128), nullable=False),
                sa.Column("platform", sa.String(length=32), nullable=False, server_default="android"),
                sa.Column("device_id", sa.Integer(), nullable=True),
                sa.Column("capture_status", sa.String(length=32), nullable=False, server_default="draft"),
            ],
        ),
        (
            "app_automation_launch_time",
            [
                sa.Column("name", sa.String(length=128), nullable=False),
                sa.Column("platform", sa.String(length=32), nullable=False, server_default="android"),
                sa.Column("package_name", sa.String(length=256), nullable=True),
                sa.Column("cold_start_ms", sa.Integer(), nullable=True),
                sa.Column("warm_start_ms", sa.Integer(), nullable=True),
            ],
        ),
        (
            "app_automation_report",
            [
                sa.Column("title", sa.String(length=256), nullable=False),
                sa.Column("report_type", sa.String(length=32), nullable=False, server_default="execution"),
                sa.Column("report_status", sa.String(length=32), nullable=False, server_default="draft"),
                sa.Column("execution_id", sa.Integer(), nullable=True),
            ],
        ),
        (
            "app_automation_element_strategy",
            [
                sa.Column("name", sa.String(length=128), nullable=False),
                sa.Column("code", sa.String(length=64), nullable=False),
                sa.Column("platform", sa.String(length=32), nullable=False, server_default="android"),
                sa.Column("locator_type", sa.String(length=32), nullable=False, server_default="xpath"),
                sa.Column("locator_value", sa.Text(), nullable=True),
            ],
        ),
    ]:
        cols = [*_mixin_columns(), sa.Column("project_id", sa.Integer(), nullable=False)]
        cols.extend(extra)
        uq = None
        if table == "app_automation_element_strategy":
            uq = sa.UniqueConstraint("project_id", "code", name="uq_app_automation_element_strategy_code")
        op.create_table(
            table,
            *cols,
            sa.ForeignKeyConstraint(["project_id"], ["app_automation_project.id"], ondelete="CASCADE"),
            sa.PrimaryKeyConstraint("id"),
            *( [uq] if uq else [] ),
        )


def downgrade() -> None:
    for name in [
        "app_automation_element_strategy",
        "app_automation_report",
        "app_automation_launch_time",
        "app_automation_network_capture",
        "app_automation_performance",
        "app_automation_monkey_task",
        "app_automation_execution",
        "app_automation_case",
        "app_automation_device",
        "app_automation_project",
    ]:
        op.drop_table(name)
