# -*- coding: utf-8 -*-
# @author: ntesterc

"""extend app automation module columns

Revision ID: b2c3d4e5f6a7
Revises: a1b2c3d4e5f6
Create Date: 2026-07-03
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "b2c3d4e5f6a7"
down_revision: Union[str, None] = "a1b2c3d4e5f6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "app_automation_performance",
        sa.Column("package_name", sa.String(length=256), nullable=True, comment="包名"),
    )
    op.add_column(
        "app_automation_performance",
        sa.Column("sample_seconds", sa.Integer(), nullable=False, server_default="30", comment="采样间隔秒"),
    )
    op.add_column(
        "app_automation_performance",
        sa.Column("metrics_json", sa.Text(), nullable=True, comment="指标JSON"),
    )
    op.add_column(
        "app_automation_performance",
        sa.Column("started_at", sa.DateTime(), nullable=True, comment="开始时间"),
    )
    op.add_column(
        "app_automation_performance",
        sa.Column("finished_at", sa.DateTime(), nullable=True, comment="结束时间"),
    )

    op.add_column(
        "app_automation_network_capture",
        sa.Column("package_name", sa.String(length=256), nullable=True, comment="包名"),
    )
    op.add_column(
        "app_automation_network_capture",
        sa.Column("filter_host", sa.String(length=256), nullable=True, comment="Host过滤"),
    )
    op.add_column(
        "app_automation_network_capture",
        sa.Column("summary_json", sa.Text(), nullable=True, comment="抓包摘要JSON"),
    )
    op.add_column(
        "app_automation_network_capture",
        sa.Column("request_count", sa.Integer(), nullable=False, server_default="0", comment="命中请求数"),
    )
    op.add_column(
        "app_automation_network_capture",
        sa.Column("started_at", sa.DateTime(), nullable=True, comment="开始时间"),
    )
    op.add_column(
        "app_automation_network_capture",
        sa.Column("finished_at", sa.DateTime(), nullable=True, comment="结束时间"),
    )

    op.add_column(
        "app_automation_report",
        sa.Column("monkey_task_id", sa.Integer(), nullable=True, comment="Monkey任务ID"),
    )
    op.add_column(
        "app_automation_report",
        sa.Column("case_id", sa.Integer(), nullable=True, comment="用例ID"),
    )
    op.add_column(
        "app_automation_report",
        sa.Column("summary_json", sa.Text(), nullable=True, comment="摘要JSON"),
    )
    op.add_column(
        "app_automation_report",
        sa.Column("html_content", sa.Text(), nullable=True, comment="HTML报告"),
    )

    op.add_column(
        "app_automation_element_strategy",
        sa.Column("page_name", sa.String(length=128), nullable=True, comment="页面名"),
    )
    op.add_column(
        "app_automation_element_strategy",
        sa.Column("timeout_ms", sa.Integer(), nullable=False, server_default="5000", comment="超时毫秒"),
    )
    op.add_column(
        "app_automation_element_strategy",
        sa.Column("strategy_status", sa.String(length=32), nullable=False, server_default="active", comment="策略状态"),
    )


def downgrade() -> None:
    for table, cols in [
        ("app_automation_element_strategy", ["page_name", "timeout_ms", "strategy_status"]),
        ("app_automation_report", ["monkey_task_id", "case_id", "summary_json", "html_content"]),
        (
            "app_automation_network_capture",
            ["package_name", "filter_host", "summary_json", "request_count", "started_at", "finished_at"],
        ),
        (
            "app_automation_performance",
            ["package_name", "sample_seconds", "metrics_json", "started_at", "finished_at"],
        ),
    ]:
        for col in cols:
            op.drop_column(table, col)
