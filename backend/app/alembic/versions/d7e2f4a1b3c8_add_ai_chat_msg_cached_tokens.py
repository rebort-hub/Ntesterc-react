# -*- coding: utf-8 -*-
# @author: ntesterc

"""add ai_chat_msg.cached_tokens for cache hit statistics

Revision ID: d7e2f4a1b3c8
Revises: c6f1a3b2d4e6
Create Date: 2026-06-05

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "d7e2f4a1b3c8"
down_revision: Union[str, None] = "c6f1a3b2d4e6"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column(
        "ai_chat_msg",
        sa.Column(
            "cached_tokens",
            sa.Integer(),
            nullable=False,
            server_default="0",
            comment="缓存/裁剪节省token数量",
        ),
    )


def downgrade() -> None:
    op.drop_column("ai_chat_msg", "cached_tokens")
