# -*- coding: utf-8 -*-
# @author: ntesterc

import os
import sys

if sys.platform == "win32":
    import asyncio

    asyncio.set_event_loop_policy(asyncio.WindowsProactorEventLoopPolicy())

import typer
import uvicorn
from alembic import command
from alembic.config import Config
from fastapi import FastAPI

from app.common.enums import EnvironmentEnum

ntesterc_cli = typer.Typer()
alembic_cfg = Config("alembic.ini")


def create_app() -> FastAPI:
    """
    创建 FastAPI 应用实例并完成日志、中间件、路由与静态资源注册。

    返回:
    - FastAPI: 已配置生命周期的应用对象。
    """
    from app.config.setting import settings
    from app.scripts.init_app import (
        lifespan,
        register_exceptions,
        register_files,
        register_middlewares,
        register_routers,
        reset_api_docs,
        register_mcp,
    )

    # 创建FastAPI应用
    app = FastAPI(**settings.FASTAPI_CONFIG, lifespan=lifespan)

    from app.core.logger import setup_logging


    setup_logging()

    register_exceptions(app)

    register_middlewares(app)

    register_routers(app)

    register_files(app)

    reset_api_docs(app)

    register_mcp(app)

    return app


@ntesterc_cli.command(
    name="run",
    help="启动 Ntesterc 服务（配置见 backend/env/.env）",
)
def run(
    sync_missing_columns: bool = typer.Option(
        False,
        "--sync-missing-columns",
        help="启动时比对并自动补齐已有表缺失字段及其简单索引",
    ),
) -> None:
    """
    读取 backend/env/.env 并启动 Uvicorn（ENVIRONMENT=dev 时开启热重载）。

    返回:
    - None
    """
    try:
        os.environ["SYNC_MISSING_COLUMNS"] = "1" if sync_missing_columns else "0"
        typer.echo("项目启动中...")

        from app.config.setting import get_settings

        get_settings.cache_clear()
        settings = get_settings()

        from app.core.logger import setup_logging

        setup_logging()

        from app.utils.banner import worship

        env_value = (
            settings.ENVIRONMENT.value
            if hasattr(settings.ENVIRONMENT, "value")
            else str(settings.ENVIRONMENT)
        )
        worship(env_value)

        uvicorn.run(
            app="main:create_app",
            host=settings.SERVER_HOST,
            port=settings.SERVER_PORT,
            reload=settings.ENVIRONMENT == EnvironmentEnum.DEV,
            factory=True,
            log_config=None,
        )
    finally:
        from app.core.logger import cleanup_logging

        cleanup_logging()


@ntesterc_cli.command(
    name="reset",
    help="删除所有表并重新建表、导入种子数据（会清空业务数据，慎用）",
)
def reset() -> None:
    """
    删表后重建并导入 scripts/data 下的种子数据。

    返回:
    - None
    """
    import asyncio

    from app.config.setting import get_settings

    get_settings.cache_clear()
    settings = get_settings()

    from app.core.database import drop_tables
    from app.core.logger import setup_logging
    from app.scripts.initialize import InitializeData

    setup_logging()

    async def _reset() -> None:
        typer.echo(f"正在删除 {settings.DATABASE_NAME} 库中的所有表...")
        await drop_tables()
        typer.echo("表已删除，正在建表并导入种子数据...")
        await InitializeData().init_db()
        typer.echo("数据库重置完成。")

    asyncio.run(_reset())


@ntesterc_cli.command(
    name="revision",
    help="生成新的 Alembic 迁移脚本",
)
def revision() -> None:
    """
    使用 Alembic 自动生成迁移脚本（autogenerate）。

    返回:
    - None
    """
    from app.config.setting import get_settings

    get_settings.cache_clear()
    command.revision(alembic_cfg, autogenerate=True, message="迁移脚本")
    typer.echo("迁移脚本已生成")


@ntesterc_cli.command(
    name="upgrade",
    help="应用最新的 Alembic 迁移",
)
def upgrade() -> None:
    """
    将数据库升级到 Alembic 最新版本（head）。

    返回:
    - None
    """
    from app.config.setting import get_settings

    get_settings.cache_clear()
    command.upgrade(alembic_cfg, "head")
    typer.echo("所有迁移已应用。")


if __name__ == "__main__":
    ntesterc_cli()
