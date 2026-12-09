# -*- coding: utf-8 -*-
"""云端多进程执行入口。"""
from __future__ import annotations

import asyncio
from typing import Any


async def _run_async(data: dict[str, Any], run_browser_type: int, execution_id: int, project_id: int | None) -> None:
    from .bootstrap import register_engine_modules

    register_engine_modules()
    from plugin.module_uitest.engine.playwright_runner import run_web_async  # noqa: WPS433
    from plugin.module_uitest.engine.writer import SyncJobWriter  # noqa: WPS433

    writer = SyncJobWriter(execution_id)
    browser = int(data.get("browser") or 1)
    cdp_url = str(data.get("cdp_url") or "")
    try:
        await run_web_async(data, run_browser_type, writer=writer, cdp_url=cdp_url)
    except Exception:
        await writer.mark_execution_finished(browser, success=False, message="执行异常")
        raise


def run_web_task_in_process(
    data: dict[str, Any],
    run_browser_type: int,
    execution_id: int,
    project_id: int | None = None,
) -> None:
    """multiprocessing 进程入口。"""
    asyncio.run(_run_async(data, run_browser_type, execution_id, project_id))
