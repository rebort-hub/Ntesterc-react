# -*- coding: utf-8 -*-
# @author: ntesterc

"""extend ui automation agent browser fields

Revision ID: f6a7b8c9d0e1
Revises: e5f6a7b8c9d0
Create Date: 2026-07-08
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f6a7b8c9d0e1"
down_revision: Union[str, None] = "e5f6a7b8c9d0"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "ui_automation_agent",
        sa.Column("instance_code", sa.String(length=64), nullable=True, comment="实例展示编码"),
    )
    op.add_column(
        "ui_automation_agent",
        sa.Column("cdp_url", sa.String(length=1024), nullable=True, comment="CDP 调试地址"),
    )
    op.add_column(
        "ui_automation_agent",
        sa.Column("current_url", sa.String(length=2048), nullable=True, comment="当前页面 URL"),
    )
    op.add_column(
        "ui_automation_agent",
        sa.Column("viewport_width", sa.Integer(), nullable=True, comment="视口宽度"),
    )
    op.add_column(
        "ui_automation_agent",
        sa.Column("viewport_height", sa.Integer(), nullable=True, comment="视口高度"),
    )
    op.add_column(
        "ui_automation_agent",
        sa.Column("os_name", sa.String(length=64), nullable=True, comment="操作系统"),
    )
    op.add_column(
        "ui_automation_agent",
        sa.Column("ip_address", sa.String(length=64), nullable=True, comment="IP 地址"),
    )
    op.add_column(
        "ui_automation_agent",
        sa.Column("preview_image_url", sa.String(length=1024), nullable=True, comment="最近截图 URL"),
    )
    op.add_column(
        "ui_automation_agent",
        sa.Column("metrics_json", sa.Text(), nullable=True, comment="运行指标 JSON"),
    )


def downgrade() -> None:
    op.drop_column("ui_automation_agent", "metrics_json")
    op.drop_column("ui_automation_agent", "preview_image_url")
    op.drop_column("ui_automation_agent", "ip_address")
    op.drop_column("ui_automation_agent", "os_name")
    op.drop_column("ui_automation_agent", "viewport_height")
    op.drop_column("ui_automation_agent", "viewport_width")
    op.drop_column("ui_automation_agent", "current_url")
    op.drop_column("ui_automation_agent", "cdp_url")
    op.drop_column("ui_automation_agent", "instance_code")
