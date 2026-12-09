# -*- coding: utf-8 -*-
# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from sqlalchemy import select
from sqlalchemy.engine import Result

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import AppRecorderSessionModel, AppRecorderStepModel
from .schema import AppRecorderSessionCreateSchema


class AppRecorderSessionCRUD(
    CRUDBase[AppRecorderSessionModel, AppRecorderSessionCreateSchema, AppRecorderSessionCreateSchema]
):
    """录制会话数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=AppRecorderSessionModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> AppRecorderSessionModel | None:
        return await self.get(id=id, preload=preload)

    async def get_by_session_key_crud(self, session_key: str) -> AppRecorderSessionModel | None:
        return await self.get(session_key=session_key)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[AppRecorderSessionModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)


class AppRecorderStepCRUD(CRUDBase[AppRecorderStepModel, dict, dict]):
    """录制步骤数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=AppRecorderStepModel, auth=auth)

    async def get_obj_list_by_session_crud(
        self, session_id: int, limit: int = 500
    ) -> Sequence[AppRecorderStepModel]:
        sql = (
            select(self.model)
            .where(
                self.model.session_id == session_id,
                self.model.is_deleted == False,  # noqa: E712
            )
            .order_by(self.model.step_order.asc(), self.model.id.asc())
            .limit(limit)
        )
        result: Result = await self.auth.db.execute(sql)
        return result.scalars().all()

    async def delete_by_session_crud(self, session_id: int) -> None:
        rows = await self.get_obj_list_by_session_crud(session_id, limit=5000)
        if rows:
            await self.delete(ids=[row.id for row in rows])
