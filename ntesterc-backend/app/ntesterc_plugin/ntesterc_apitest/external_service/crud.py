# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoExternalServiceModel
from .schema import ApiAutoExternalServiceCreateSchema, ApiAutoExternalServiceUpdateSchema


class ApiAutoExternalServiceCRUD(
    CRUDBase[ApiAutoExternalServiceModel, ApiAutoExternalServiceCreateSchema, ApiAutoExternalServiceUpdateSchema]
):
    """外部服务数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoExternalServiceModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> ApiAutoExternalServiceModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[ApiAutoExternalServiceModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def create_obj_crud(self, data: ApiAutoExternalServiceCreateSchema) -> ApiAutoExternalServiceModel | None:
        return await self.create(data=data)

    async def update_obj_crud(
        self, id: int, data: ApiAutoExternalServiceUpdateSchema
    ) -> ApiAutoExternalServiceModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)
