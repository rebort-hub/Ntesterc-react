# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoMockRuleModel
from .schema import ApiAutoMockRuleItemSchema


class ApiAutoMockRuleCRUD(CRUDBase[ApiAutoMockRuleModel, ApiAutoMockRuleItemSchema, ApiAutoMockRuleItemSchema]):
    """Mock 规则数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoMockRuleModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> ApiAutoMockRuleModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[ApiAutoMockRuleModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def delete_by_collection_crud(self, collection_id: int) -> None:
        rows = await self.list(search={"collection_id": ("eq", collection_id)})
        if rows:
            await self.delete(ids=[row.id for row in rows])
