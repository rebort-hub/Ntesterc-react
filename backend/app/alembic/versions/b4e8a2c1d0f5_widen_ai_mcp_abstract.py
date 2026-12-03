# -*- coding: utf-8 -*-
# @author: ntesterc

"""widen ai_mcp.abstract for seed text

Revision ID: b4e8a2c1d0f5
Revises: 771d0ea0e6e9
Create Date: 2026-05-14

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

revision: str = "b4e8a2c1d0f5"
down_revision: Union[str, None] = "771d0ea0e6e9"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "ai_mcp",
        "abstract",
        existing_type=mysql.VARCHAR(length=200),
        type_=sa.String(length=500),
        existing_comment="摘要",
        existing_nullable=False,
    )


def downgrade() -> None:
    op.alter_column(
        "ai_mcp",
        "abstract",
        existing_type=sa.String(length=500),
        type_=mysql.VARCHAR(length=200),
        existing_comment="摘要",
        existing_nullable=False,
    )
