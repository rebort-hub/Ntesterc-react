# -*- coding: utf-8 -*-
# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from sqlalchemy import func, select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from ..case.model import AppCaseModel
from .model import AppCaseSuiteModel
from .schema import AppCaseSuiteCreateSchema, AppCaseSuiteUpdateSchema


class AppCaseSuiteCRUD(CRUDBase[AppCaseSuiteModel, AppCaseSuiteCreateSchema, AppCaseSuiteUpdateSchema]):
    """APP用例集数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=AppCaseSuiteModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> AppCaseSuiteModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[AppCaseSuiteModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def create_obj_crud(self, data: AppCaseSuiteCreateSchema) -> AppCaseSuiteModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: AppCaseSuiteUpdateSchema) -> AppCaseSuiteModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)

    async def count_cases_by_suite_ids(self, suite_ids: list[int]) -> dict[int, int]:
        if not suite_ids:
            return {}
        stmt = (
            select(AppCaseModel.suite_id, func.count(AppCaseModel.id))
            .where(
                AppCaseModel.suite_id.in_(suite_ids),
                AppCaseModel.is_deleted == False,  # noqa: E712
            )
            .group_by(AppCaseModel.suite_id)
        )
        result = await self.auth.db.execute(stmt)
        return {int(row[0]): int(row[1]) for row in result.all() if row[0] is not None}
