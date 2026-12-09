# -*- coding: utf-8 -*-
# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from sqlalchemy import update

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import AppExecutionModel
from .schema import AppExecutionCreateSchema, AppExecutionUpdateSchema


class AppExecutionCRUD(CRUDBase[AppExecutionModel, AppExecutionCreateSchema, AppExecutionUpdateSchema]):
    """执行记录数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=AppExecutionModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> AppExecutionModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[AppExecutionModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def create_obj_crud(self, data: AppExecutionCreateSchema) -> AppExecutionModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: AppExecutionUpdateSchema) -> AppExecutionModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)

    async def recycle_obj_crud(self, ids: list[int]) -> None:
        stmt = (
            update(self.model)
            .where(self.model.id.in_(ids), self.model.is_deleted == False)  # noqa: E712
            .values(is_recycled=True)
        )
        await self.auth.db.execute(stmt)
        await self.auth.db.flush()

    async def restore_obj_crud(self, id: int) -> AppExecutionModel | None:
        obj = await self.get_obj_by_id_crud(id=id)
        if not obj or not obj.is_recycled:
            return None
        stmt = update(self.model).where(self.model.id == id).values(is_recycled=False)
        await self.auth.db.execute(stmt)
        await self.auth.db.flush()
        return await self.get_obj_by_id_crud(id=id)
