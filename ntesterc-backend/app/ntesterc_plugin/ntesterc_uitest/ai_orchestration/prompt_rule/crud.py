# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import UiAutoAiPromptRuleModel
from .schema import UiAutoAiPromptRuleCreateSchema, UiAutoAiPromptRuleUpdateSchema


class UiAutoAiPromptRuleCRUD(CRUDBase[UiAutoAiPromptRuleModel, UiAutoAiPromptRuleCreateSchema, UiAutoAiPromptRuleUpdateSchema]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=UiAutoAiPromptRuleModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> UiAutoAiPromptRuleModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[UiAutoAiPromptRuleModel]:
        return await self.list(search=search, order_by=order_by)

    async def create_obj_crud(self, data: UiAutoAiPromptRuleCreateSchema) -> UiAutoAiPromptRuleModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: UiAutoAiPromptRuleUpdateSchema) -> UiAutoAiPromptRuleModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)

    async def count_crud(self, search: dict | None = None) -> int:
        rows = await self.get_obj_list_crud(search=search)
        return len(rows)
