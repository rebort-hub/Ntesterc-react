# -*- coding: utf-8 -*-
# @author: ntesterc

"""add execution recycle flag

Revision ID: q7r8s9t0u1v2
Revises: p6q7r8s9t0u1
Create Date: 2026-09-18
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "q7r8s9t0u1v2"
down_revision: Union[str, None] = "p6q7r8s9t0u1"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "apptest_execution",
        sa.Column("is_recycled", sa.Boolean(), nullable=False, server_default=sa.false(), comment="是否在回收站"),
    )
    op.add_column(
        "uitest_job",
        sa.Column("is_recycled", sa.Boolean(), nullable=False, server_default=sa.false(), comment="是否在回收站"),
    )


def downgrade() -> None:
    op.drop_column("uitest_job", "is_recycled")
    op.drop_column("apptest_execution", "is_recycled")
