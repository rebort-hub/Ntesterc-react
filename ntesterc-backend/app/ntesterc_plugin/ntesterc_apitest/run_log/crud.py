# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoRunLogModel
from .schema import ApiAutoRunLogCreateSchema, ApiAutoRunLogUpdateSchema


class ApiAutoRunLogCRUD(CRUDBase[ApiAutoRunLogModel, ApiAutoRunLogCreateSchema, ApiAutoRunLogUpdateSchema]):
    """执行记录数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoRunLogModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> ApiAutoRunLogModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
        limit: int | None = None,
    ) -> Sequence[ApiAutoRunLogModel]:
        obj_list = await self.list(search=search, order_by=order_by, preload=preload)
        if limit is not None:
            return obj_list[:limit]
        return obj_list

    async def create_obj_crud(self, data: ApiAutoRunLogCreateSchema) -> ApiAutoRunLogModel | None:
        return await self.create(data=data)

    async def update_obj_crud(
        self, id: int, data: ApiAutoRunLogUpdateSchema
    ) -> ApiAutoRunLogModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)
