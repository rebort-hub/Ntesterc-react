# -*- coding: utf-8 -*-
# @author: ntesterc

"""widen sys_param.config_value for large JSON (e.g. AI model providers)

Revision ID: c6f1a3b2d4e6
Revises: b4e8a2c1d0f5
Create Date: 2026-06-04

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import mysql

revision: str = "c6f1a3b2d4e6"
down_revision: Union[str, None] = "b4e8a2c1d0f5"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.alter_column(
        "sys_param",
        "config_value",
        existing_type=mysql.VARCHAR(length=500),
        type_=sa.Text(),
        existing_comment="参数键值",
        existing_nullable=True,
    )


def downgrade() -> None:
    op.alter_column(
        "sys_param",
        "config_value",
        existing_type=sa.Text(),
        type_=mysql.VARCHAR(length=500),
        existing_comment="参数键值",
        existing_nullable=True,
    )
