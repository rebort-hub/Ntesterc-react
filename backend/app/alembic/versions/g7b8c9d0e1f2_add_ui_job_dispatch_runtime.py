# -*- coding: utf-8 -*-
"""add ui job dispatch/runtime json

Revision ID: g7b8c9d0e1f2
Revises: f6a7b8c9d0e1
Create Date: 2026-07-08
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "g7b8c9d0e1f2"
down_revision: Union[str, None] = "f6a7b8c9d0e1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "uitest_job",
        sa.Column("dispatch_json", sa.Text(), nullable=True, comment="派发配置JSON"),
    )
    op.add_column(
        "uitest_job",
        sa.Column("runtime_json", sa.Text(), nullable=True, comment="运行时状态JSON"),
    )


def downgrade() -> None:
    op.drop_column("uitest_job", "runtime_json")
    op.drop_column("uitest_job", "dispatch_json")
