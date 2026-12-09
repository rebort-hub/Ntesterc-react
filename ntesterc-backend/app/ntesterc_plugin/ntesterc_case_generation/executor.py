# @author: ntesterc

from __future__ import annotations

import asyncio

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_database import async_db_session
from app.ntesterc_core.ntesterc_logging import log


async def execute_case_generation_task(task_id: int, user_id: int | None = None) -> None:
    from app.api.v1.ntesterc_system.user.model import UserModel

    from .service import CaseGenerationService

    async with async_db_session() as db:
        auth = AuthSchema(db=db, user=None, check_data_scope=False)
        if user_id is not None:
            auth.user = await db.get(UserModel, user_id)
        try:
            await CaseGenerationService.run_task_service(auth, task_id)
            await db.commit()
        except Exception as exc:
            await db.rollback()
            log.error("用例生成任务 %s 执行失败: %s", task_id, exc)


def schedule_case_generation_task(task_id: int, user_id: int | None = None) -> None:
    asyncio.create_task(execute_case_generation_task(task_id, user_id=user_id))
