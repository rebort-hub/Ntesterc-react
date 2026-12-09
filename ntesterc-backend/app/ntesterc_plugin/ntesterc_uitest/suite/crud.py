# -*- coding: utf-8 -*-
# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from sqlalchemy import func, select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from ..case.model import UiCaseModel
from .model import UiCaseSuiteModel
from .schema import UiCaseSuiteCreateSchema, UiCaseSuiteUpdateSchema


class UiCaseSuiteCRUD(CRUDBase[UiCaseSuiteModel, UiCaseSuiteCreateSchema, UiCaseSuiteUpdateSchema]):
    """用例集数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=UiCaseSuiteModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> UiCaseSuiteModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[UiCaseSuiteModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def create_obj_crud(self, data: UiCaseSuiteCreateSchema) -> UiCaseSuiteModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: UiCaseSuiteUpdateSchema) -> UiCaseSuiteModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)

    async def count_cases_by_suite_ids(self, suite_ids: list[int]) -> dict[int, int]:
        if not suite_ids:
            return {}
        stmt = (
            select(UiCaseModel.suite_id, func.count(UiCaseModel.id))
            .where(
                UiCaseModel.suite_id.in_(suite_ids),
                UiCaseModel.is_deleted == False,  # noqa: E712
                UiCaseModel.is_recycled == False,  # noqa: E712
            )
            .group_by(UiCaseModel.suite_id)
        )
        result = await self.auth.db.execute(stmt)
        return {int(row[0]): int(row[1]) for row in result.all() if row[0] is not None}
