# @author: ntesterc
"""Worker 侧执行入口（拉取作业后本地执行）。"""

from __future__ import annotations

import asyncio

from app.ntesterc_core.ntesterc_logging import log

from ..run_batch.executor import execute_batch_execution


async def run_pulled_batch(execution_id: int, *, user_id: int | None = None) -> None:
    """在 Worker 节点本地执行已分配的作业。"""
    try:
        await execute_batch_execution(execution_id, user_id=user_id)
    except Exception:
        log.exception("Worker 执行拉取作业失败 execution_id=%s", execution_id)


def schedule_pulled_batch(execution_id: int, *, user_id: int | None = None) -> None:
    """异步投递拉取到的作业。"""

    async def _wrapper() -> None:
        await run_pulled_batch(execution_id, user_id=user_id)

    asyncio.create_task(_wrapper())
