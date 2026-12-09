# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoAiWorkspaceDraftModel
from .schema import ApiAutoAiWorkspaceDraftCreateSchema, ApiAutoAiWorkspaceDraftUpdateSchema


class ApiAutoAiWorkspaceDraftCRUD(
    CRUDBase[
        ApiAutoAiWorkspaceDraftModel,
        ApiAutoAiWorkspaceDraftCreateSchema,
        ApiAutoAiWorkspaceDraftUpdateSchema,
    ]
):
    """AI 工作台草稿数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoAiWorkspaceDraftModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> ApiAutoAiWorkspaceDraftModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
        limit: int | None = None,
    ) -> Sequence[ApiAutoAiWorkspaceDraftModel]:
        rows = await self.list(search=search, order_by=order_by, preload=preload)
        if limit is not None and limit > 0:
            return list(rows)[:limit]
        return rows

    async def create_obj_crud(
        self, data: ApiAutoAiWorkspaceDraftCreateSchema
    ) -> ApiAutoAiWorkspaceDraftModel | None:
        return await self.create(data=data)

    async def update_obj_crud(
        self, id: int, data: ApiAutoAiWorkspaceDraftUpdateSchema
    ) -> ApiAutoAiWorkspaceDraftModel | None:
        return await self.update(id=id, data=data)
