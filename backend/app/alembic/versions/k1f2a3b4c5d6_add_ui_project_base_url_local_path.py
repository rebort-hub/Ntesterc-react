# -*- coding: utf-8 -*-
# @author: ntesterc

"""add base_url and local_path to uitest_project

Revision ID: k1f2a3b4c5d6
Revises: j0e1f2a3b4c5
Create Date: 2026-09-09
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "k1f2a3b4c5d6"
down_revision: Union[str, None] = "j0e1f2a3b4c5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "uitest_project",
        sa.Column("base_url", sa.String(length=1024), nullable=True, comment="基础URL"),
    )
    op.add_column(
        "uitest_project",
        sa.Column("local_path", sa.String(length=1024), nullable=True, comment="本地项目路径"),
    )


def downgrade() -> None:
    op.drop_column("uitest_project", "local_path")
    op.drop_column("uitest_project", "base_url")
