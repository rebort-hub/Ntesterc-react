# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoStressJobModel
from .schema import ApiAutoStressJobCreateSchema, ApiAutoStressJobUpdateSchema


class ApiAutoStressJobCRUD(
    CRUDBase[ApiAutoStressJobModel, ApiAutoStressJobCreateSchema, ApiAutoStressJobUpdateSchema]
):
    """压测任务数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoStressJobModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> ApiAutoStressJobModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[ApiAutoStressJobModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def create_obj_crud(self, data: ApiAutoStressJobCreateSchema) -> ApiAutoStressJobModel | None:
        return await self.create(data=data)

    async def update_obj_crud(
        self, id: int, data: ApiAutoStressJobUpdateSchema
    ) -> ApiAutoStressJobModel | None:
        return await self.update(id=id, data=data)
