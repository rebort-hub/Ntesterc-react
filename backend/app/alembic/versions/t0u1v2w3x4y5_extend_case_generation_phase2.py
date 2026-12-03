# -*- coding: utf-8 -*-
# @author: ntesterc

"""extend case generation for phase2

Revision ID: t0u1v2w3x4y5
Revises: s9t0u1v2w3x4
Create Date: 2026-09-20
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "t0u1v2w3x4y5"
down_revision: Union[str, None] = "s9t0u1v2w3x4"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("case_generation_task") as batch_op:
        batch_op.alter_column("llm_model", new_column_name="ai_model", existing_type=sa.String(length=128))
        batch_op.add_column(sa.Column("knowledge_dataset_ids", sa.JSON(), nullable=True, comment="知识库数据集ID"))

    with op.batch_alter_table("case_generation_draft") as batch_op:
        batch_op.add_column(sa.Column("adopted_target", sa.String(length=32), nullable=True, comment="采纳目标"))
        batch_op.add_column(sa.Column("adopted_ref_id", sa.Integer(), nullable=True, comment="采纳目标用例ID"))


def downgrade() -> None:
    with op.batch_alter_table("case_generation_draft") as batch_op:
        batch_op.drop_column("adopted_ref_id")
        batch_op.drop_column("adopted_target")

    with op.batch_alter_table("case_generation_task") as batch_op:
        batch_op.drop_column("knowledge_dataset_ids")
        batch_op.alter_column("ai_model", new_column_name="llm_model", existing_type=sa.String(length=128))
