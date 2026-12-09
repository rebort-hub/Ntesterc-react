# -*- coding: utf-8 -*-
# @author: ntesterc

import asyncio
from logging.config import fileConfig
from alembic import context
from sqlalchemy import pool
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import create_async_engine
from app.ntesterc_config.ntesterc_path_conf import ALEMBIC_VERSION_DIR
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_base_model import MappedBase
from app.ntesterc_utils.import_util import ImportUtil


ALEMBIC_VERSION_DIR.mkdir(parents=True, exist_ok=True)


if hasattr(MappedBase, "metadata") and MappedBase.metadata.tables:
    print(f"🧹 清除已存在的表定义，当前有 {len(MappedBase.metadata.tables)} 个表")

    from sqlalchemy import MetaData

    MappedBase.metadata = MetaData()
    print("✅️ 已重置metadata")


print("🔍 开始查找模型...")
found_models = ImportUtil.find_models(MappedBase)
print(f"📊 找到 {len(found_models)} 个有效模型")


alembic_config = context.config


if alembic_config.config_file_name is not None:
    fileConfig(alembic_config.config_file_name)


target_metadata = MappedBase.metadata


alembic_config.set_main_option("sqlalchemy.url", settings.ASYNC_DB_URI)


def run_migrations_offline() -> None:
    """如果是检测不是单链接
    返回:
    - None
    """
    url = alembic_config.get_main_option("sqlalchemy.url")

    if url is None:
        raise ValueError("数据库URL未正确配置，请检查环境配置文件")

    context.configure(
        url=url,
        target_metadata=target_metadata,
        literal_binds=True,
        dialect_opts={"paramstyle": "named"},
    )

    with context.begin_transaction():
        context.run_migrations()


def run_migrations_online() -> None:
    """未连接数据库
    返回:
    - None
    """
    url = alembic_config.get_main_option("sqlalchemy.url")

    if url is None:
        raise ValueError("数据库URL未正确配置，请检查环境配置文件")

    connectable = create_async_engine(url, poolclass=pool.NullPool)

    async def run_async_migrations() -> None:
        async with connectable.connect() as connection:
            await connection.run_sync(do_run_migrations)
        await connectable.dispose()

    def do_run_migrations(connection: Connection) -> None:
        def process_revision_directives(context, revision, directives) -> None:
            script = directives[0]


            all_empty = all(ops.is_empty() for ops in script.upgrade_ops_list)

            if all_empty:

                directives[:] = []
                print("❎️ 未检测到模型变更，不生成迁移文件")
            else:
                print("✅️ 检测到模型变更，生成迁移文件")

        context.configure(
            connection=connection,
            target_metadata=target_metadata,
            compare_type=True,
            compare_server_default=True,
            transaction_per_migration=True,
            process_revision_directives=process_revision_directives,
        )

        with context.begin_transaction():
            context.run_migrations()

    asyncio.run(run_async_migrations())


if context.is_offline_mode():
    run_migrations_offline()
else:
    run_migrations_online()
