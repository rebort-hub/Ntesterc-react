# -*- coding: utf-8 -*-
"""本地 Agent Token 鉴权。"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated

from fastapi import Depends, Header
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.ntesterc_core.ntesterc_deps import db_getter
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..model import UiAgentModel


@dataclass
class LocalAgentContext:
    agent: UiAgentModel
    token: str


async def get_local_agent_context(
    db: Annotated[AsyncSession, Depends(db_getter)],
    x_agent_token: Annotated[str | None, Header(alias="X-Agent-Token")] = None,
) -> LocalAgentContext:
    token = (x_agent_token or "").strip()
    if not token:
        raise CustomException(msg="缺少 Agent Token（X-Agent-Token）", status_code=401)
    sql = select(UiAgentModel).where(
        UiAgentModel.agent_token == token,
        UiAgentModel.is_deleted == False,  # noqa: E712
    )
    result = await db.execute(sql)
    agent = result.scalar_one_or_none()
    if not agent:
        raise CustomException(msg="无效的 Agent Token", status_code=401)
    return LocalAgentContext(agent=agent, token=token)
