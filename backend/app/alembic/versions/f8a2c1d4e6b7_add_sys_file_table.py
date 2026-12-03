# -*- coding: utf-8 -*-
# @author: ntesterc

"""add sys_file table for file management

Revision ID: f8a2c1d4e6b7
Revises: eee21db55f3e
Create Date: 2026-06-26
"""

from typing import Sequence, Union

import sqlalchemy as sa
from alembic import op

revision: str = "f8a2c1d4e6b7"
down_revision: Union[str, None] = "eee21db55f3e"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "sys_file",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False, comment="主键ID"),
        sa.Column("uuid", sa.String(length=64), nullable=False, comment="UUID"),
        sa.Column("status", sa.String(length=1), nullable=False, comment="状态(0:正常 1:停用)"),
        sa.Column("description", sa.String(length=255), nullable=True, comment="描述"),
        sa.Column("created_time", sa.DateTime(), nullable=False, comment="创建时间"),
        sa.Column("updated_time", sa.DateTime(), nullable=False, comment="更新时间"),
        sa.Column("is_deleted", sa.Boolean(), nullable=False, comment="是否删除"),
        sa.Column("deleted_time", sa.DateTime(), nullable=True, comment="删除时间"),
        sa.Column("created_id", sa.Integer(), nullable=True, comment="创建人ID"),
        sa.Column("updated_id", sa.Integer(), nullable=True, comment="更新人ID"),
        sa.Column("deleted_id", sa.Integer(), nullable=True, comment="删除人ID"),
        sa.Column("name", sa.String(length=255), nullable=False, comment="原始文件名"),
        sa.Column("storage_key", sa.String(length=500), nullable=False, comment="存储 key"),
        sa.Column("url", sa.String(length=1000), nullable=False, comment="访问 URL"),
        sa.Column("size", sa.BigInteger(), nullable=False, comment="文件大小(字节)"),
        sa.Column("file_type", sa.String(length=20), nullable=False, comment="文件类型"),
        sa.Column("mime_type", sa.String(length=100), nullable=True, comment="MIME 类型"),
        sa.Column("extension", sa.String(length=20), nullable=True, comment="文件扩展名"),
        sa.Column("file_hash", sa.String(length=64), nullable=True, comment="文件 MD5"),
        sa.Column("storage_type", sa.String(length=20), nullable=False, comment="存储类型"),
        sa.Column("folder", sa.String(length=255), nullable=False, comment="文件夹路径"),
        sa.Column("uploader_name", sa.String(length=64), nullable=True, comment="上传者名称"),
        sa.PrimaryKeyConstraint("id"),
        comment="系统文件表",
    )
    op.create_index("ix_sys_file_uuid", "sys_file", ["uuid"], unique=True)
    op.create_index("ix_sys_file_id", "sys_file", ["id"], unique=False)
    op.create_index("ix_sys_file_status", "sys_file", ["status"], unique=False)
    op.create_index("ix_sys_file_is_deleted", "sys_file", ["is_deleted"], unique=False)
    op.create_index("ix_sys_file_created_time", "sys_file", ["created_time"], unique=False)
    op.create_index("ix_sys_file_updated_time", "sys_file", ["updated_time"], unique=False)
    op.create_index("ix_sys_file_deleted_time", "sys_file", ["deleted_time"], unique=False)


def downgrade() -> None:
    op.drop_index("ix_sys_file_deleted_time", table_name="sys_file")
    op.drop_index("ix_sys_file_updated_time", table_name="sys_file")
    op.drop_index("ix_sys_file_created_time", table_name="sys_file")
    op.drop_index("ix_sys_file_is_deleted", table_name="sys_file")
    op.drop_index("ix_sys_file_status", table_name="sys_file")
    op.drop_index("ix_sys_file_id", table_name="sys_file")
    op.drop_index("ix_sys_file_uuid", table_name="sys_file")
    op.drop_table("sys_file")
