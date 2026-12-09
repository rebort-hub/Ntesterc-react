# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoRunPlanExecutionModel, ApiAutoRunPlanModel
from .schema import ApiAutoRunPlanCreateSchema, ApiAutoRunPlanExecutionOutSchema, ApiAutoRunPlanUpdateSchema


class ApiAutoRunPlanCRUD(CRUDBase[ApiAutoRunPlanModel, ApiAutoRunPlanCreateSchema, ApiAutoRunPlanUpdateSchema]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoRunPlanModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> ApiAutoRunPlanModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[ApiAutoRunPlanModel]:
        return await self.list(search=search, order_by=order_by or [{"id": "desc"}])

    async def create_obj_crud(self, data: ApiAutoRunPlanCreateSchema) -> ApiAutoRunPlanModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: ApiAutoRunPlanUpdateSchema) -> ApiAutoRunPlanModel | None:
        return await self.update(id=id, data=data)


class ApiAutoRunPlanExecutionCRUD(CRUDBase[ApiAutoRunPlanExecutionModel, dict, dict]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoRunPlanExecutionModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> ApiAutoRunPlanExecutionModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[ApiAutoRunPlanExecutionModel]:
        return await self.list(search=search, order_by=order_by or [{"id": "desc"}])

    async def create_row(self, **kwargs: Any) -> ApiAutoRunPlanExecutionModel | None:
        row = ApiAutoRunPlanExecutionModel(**kwargs)
        self.auth.db.add(row)
        await self.auth.db.flush()
        await self.auth.db.refresh(row)
        return row

    async def update_row(self, row: ApiAutoRunPlanExecutionModel, **kwargs: Any) -> ApiAutoRunPlanExecutionModel:
        for key, value in kwargs.items():
            if hasattr(row, key):
                setattr(row, key, value)
        if self.auth.user and hasattr(row, "updated_id"):
            row.updated_id = self.auth.user.id
        await self.auth.db.flush()
        return row

    @staticmethod
    def out(row: ApiAutoRunPlanExecutionModel) -> dict:
        return ApiAutoRunPlanExecutionOutSchema.model_validate(row).model_dump()
