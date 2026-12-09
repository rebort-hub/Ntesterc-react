# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoRunReportModel
from .schema import ApiAutoRunReportOutSchema


class ApiAutoRunReportCRUD(CRUDBase[ApiAutoRunReportModel, dict, dict]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoRunReportModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> ApiAutoRunReportModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[ApiAutoRunReportModel]:
        return await self.list(search=search, order_by=order_by or [{"id": "desc"}])

    async def create_row(self, **kwargs: Any) -> ApiAutoRunReportModel:
        row = ApiAutoRunReportModel(**kwargs)
        if self.auth.user and hasattr(row, "created_id"):
            row.created_id = self.auth.user.id
        self.auth.db.add(row)
        await self.auth.db.flush()
        await self.auth.db.refresh(row)
        return row

    @staticmethod
    def out(row: ApiAutoRunReportModel) -> dict:
        return ApiAutoRunReportOutSchema.model_validate(row).model_dump()
