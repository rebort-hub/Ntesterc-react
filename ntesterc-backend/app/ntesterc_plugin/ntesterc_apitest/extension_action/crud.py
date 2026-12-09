# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoExtensionActionModel
from .schema import ApiAutoExtensionActionCreateSchema, ApiAutoExtensionActionUpdateSchema


class ApiAutoExtensionActionCRUD(
    CRUDBase[ApiAutoExtensionActionModel, ApiAutoExtensionActionCreateSchema, ApiAutoExtensionActionUpdateSchema]
):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoExtensionActionModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> ApiAutoExtensionActionModel | None:
        return await self.get(id=id)

    async def get_by_name(self, project_id: int, name: str) -> ApiAutoExtensionActionModel | None:
        return await self.get(project_id=project_id, name=name)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[ApiAutoExtensionActionModel]:
        return await self.list(search=search, order_by=order_by or [{"updated_time": "desc"}])

    async def create_obj_crud(self, data: ApiAutoExtensionActionCreateSchema) -> ApiAutoExtensionActionModel | None:
        return await self.create(data=data)

    async def update_obj_crud(
        self, id: int, data: ApiAutoExtensionActionUpdateSchema
    ) -> ApiAutoExtensionActionModel | None:
        return await self.update(id=id, data=data)
