# -*- coding: utf-8 -*-
# @author: ntesterc

"""add defect cc_ids

Revision ID: v2w3x4y5z6a7
Revises: u1v2w3x4y5z6
Create Date: 2026-10-16
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "v2w3x4y5z6a7"
down_revision: Union[str, None] = "u1v2w3x4y5z6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "project_defect",
        sa.Column("cc_ids", sa.JSON(), nullable=True, comment="抄送用户ID列表"),
    )


def downgrade() -> None:
    op.drop_column("project_defect", "cc_ids")
