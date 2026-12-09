# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoRunBatchExecutionModel, ApiAutoRunBatchModel
from .schema import (
    ApiAutoRunBatchCreateSchema,
    ApiAutoRunBatchExecutionOutSchema,
    ApiAutoRunBatchUpdateSchema,
)


class ApiAutoRunBatchCRUD(CRUDBase[ApiAutoRunBatchModel, ApiAutoRunBatchCreateSchema, ApiAutoRunBatchUpdateSchema]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoRunBatchModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int, preload: list[str | Any] | None = None) -> ApiAutoRunBatchModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[ApiAutoRunBatchModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def create_obj_crud(self, data: ApiAutoRunBatchCreateSchema) -> ApiAutoRunBatchModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: ApiAutoRunBatchUpdateSchema) -> ApiAutoRunBatchModel | None:
        return await self.update(id=id, data=data)


class ApiAutoRunBatchExecutionCRUD(CRUDBase[ApiAutoRunBatchExecutionModel, dict, dict]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoRunBatchExecutionModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> ApiAutoRunBatchExecutionModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[ApiAutoRunBatchExecutionModel]:
        return await self.list(search=search, order_by=order_by or [{"id": "desc"}])

    async def create_row(self, **kwargs: Any) -> ApiAutoRunBatchExecutionModel | None:
        row = ApiAutoRunBatchExecutionModel(**kwargs)
        self.auth.db.add(row)
        await self.auth.db.flush()
        await self.auth.db.refresh(row)
        return row

    async def update_row(self, row: ApiAutoRunBatchExecutionModel, **kwargs: Any) -> ApiAutoRunBatchExecutionModel:
        for key, value in kwargs.items():
            if hasattr(row, key):
                setattr(row, key, value)
        if self.auth.user and hasattr(row, "updated_id"):
            row.updated_id = self.auth.user.id
        await self.auth.db.flush()
        return row

    @staticmethod
    def out(row: ApiAutoRunBatchExecutionModel) -> dict:
        return ApiAutoRunBatchExecutionOutSchema.model_validate(row).model_dump()
