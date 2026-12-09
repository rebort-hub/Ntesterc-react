# -*- coding: utf-8 -*-
# @author: ntesterc

from collections.abc import Sequence

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import UiTestDataDatasetModel, UiTestDataParamModel
from .schema import (
    UiTestDataDatasetCreateSchema,
    UiTestDataDatasetUpdateSchema,
    UiTestDataParamCreateSchema,
    UiTestDataParamUpdateSchema,
)


class UiTestDataDatasetCRUD(CRUDBase[UiTestDataDatasetModel, UiTestDataDatasetCreateSchema, UiTestDataDatasetUpdateSchema]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=UiTestDataDatasetModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> UiTestDataDatasetModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[UiTestDataDatasetModel]:
        return await self.list(search=search, order_by=order_by)

    async def create_obj_crud(self, data: UiTestDataDatasetCreateSchema) -> UiTestDataDatasetModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: UiTestDataDatasetUpdateSchema) -> UiTestDataDatasetModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)


class UiTestDataParamCRUD(CRUDBase[UiTestDataParamModel, UiTestDataParamCreateSchema, UiTestDataParamUpdateSchema]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=UiTestDataParamModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> UiTestDataParamModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[UiTestDataParamModel]:
        return await self.list(search=search, order_by=order_by)

    async def create_obj_crud(self, data: UiTestDataParamCreateSchema) -> UiTestDataParamModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: UiTestDataParamUpdateSchema) -> UiTestDataParamModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)
