# -*- coding: utf-8 -*-
# @author: ntesterc

"""extend app automation device catalog columns

Revision ID: h8c9d0e1f2a3
Revises: g7b8c9d0e1f2
Create Date: 2026-09-08
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "h8c9d0e1f2a3"
down_revision: Union[str, None] = "g7b8c9d0e1f2"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "app_automation_device",
        sa.Column("brand", sa.String(length=64), nullable=True, comment="设备品牌"),
    )
    op.add_column(
        "app_automation_device",
        sa.Column("file_path", sa.Text(), nullable=True, comment="设备封面图URL"),
    )
    op.add_column(
        "app_automation_device",
        sa.Column("device_info", sa.JSON(), nullable=True, comment="设备规格JSON"),
    )


def downgrade() -> None:
    op.drop_column("app_automation_device", "device_info")
    op.drop_column("app_automation_device", "file_path")
    op.drop_column("app_automation_device", "brand")
