# -*- coding: utf-8 -*-
# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from sqlalchemy import func, select, update

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import UiElementModel, UiElementPageModel
from .schema import (
    UiElementCreateSchema,
    UiElementPageCreateSchema,
    UiElementPageUpdateSchema,
    UiElementUpdateSchema,
)


class UiElementPageCRUD(CRUDBase[UiElementPageModel, UiElementPageCreateSchema, UiElementPageUpdateSchema]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=UiElementPageModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> UiElementPageModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[UiElementPageModel]:
        return await self.list(search=search, order_by=order_by)

    async def create_obj_crud(self, data: UiElementPageCreateSchema) -> UiElementPageModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: UiElementPageUpdateSchema) -> UiElementPageModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)

    async def count_elements_by_page_ids(self, page_ids: list[int]) -> dict[int, int]:
        if not page_ids:
            return {}
        stmt = (
            select(UiElementModel.page_id, func.count(UiElementModel.id))
            .where(
                UiElementModel.page_id.in_(page_ids),
                UiElementModel.is_deleted == False,  # noqa: E712
                UiElementModel.is_recycled == False,  # noqa: E712
            )
            .group_by(UiElementModel.page_id)
        )
        result = await self.auth.db.execute(stmt)
        return {int(row[0]): int(row[1]) for row in result.all() if row[0] is not None}


class UiElementCRUD(CRUDBase[UiElementModel, UiElementCreateSchema, UiElementUpdateSchema]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=UiElementModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int, preload: list[str | Any] | None = None) -> UiElementModel | None:
        return await self.get(id=id, preload=preload)

    async def create_obj_crud(self, data: UiElementCreateSchema) -> UiElementModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: UiElementUpdateSchema) -> UiElementModel | None:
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
        await self.auth.db.commit()

    async def restore_obj_crud(self, id: int) -> UiElementModel | None:
        obj = await self.get_obj_by_id_crud(id=id)
        if not obj or not obj.is_recycled:
            return None
        stmt = update(self.model).where(self.model.id == id).values(is_recycled=False)
        await self.auth.db.execute(stmt)
        await self.auth.db.commit()
        return await self.get_obj_by_id_crud(id=id)
