# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from sqlalchemy import func, select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from ..test_case.model import TestCaseModel
from .model import TestCaseModuleModel
from .schema import TestCaseModuleCreateSchema, TestCaseModuleUpdateSchema


class TestCaseModuleCRUD(CRUDBase[TestCaseModuleModel, TestCaseModuleCreateSchema, TestCaseModuleUpdateSchema]):
    """测试用例模块数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=TestCaseModuleModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> TestCaseModuleModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[TestCaseModuleModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def create_obj_crud(self, data: TestCaseModuleCreateSchema) -> TestCaseModuleModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: TestCaseModuleUpdateSchema) -> TestCaseModuleModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)

    async def count_cases_by_module_ids(self, module_ids: list[int]) -> dict[int, int]:
        if not module_ids:
            return {}
        stmt = (
            select(TestCaseModel.module_id, func.count(TestCaseModel.id))
            .where(
                TestCaseModel.module_id.in_(module_ids),
                TestCaseModel.is_deleted == False,  # noqa: E712
            )
            .group_by(TestCaseModel.module_id)
        )
        result = await self.auth.db.execute(stmt)
        return {int(row[0]): int(row[1]) for row in result.all() if row[0] is not None}

    async def count_project_cases(self, project_id: int) -> int:
        stmt = select(func.count(TestCaseModel.id)).where(
            TestCaseModel.project_id == project_id,
            TestCaseModel.is_deleted == False,  # noqa: E712
        )
        result = await self.auth.db.execute(stmt)
        return int(result.scalar() or 0)

    async def count_ungrouped_cases(self, project_id: int) -> int:
        stmt = select(func.count(TestCaseModel.id)).where(
            TestCaseModel.project_id == project_id,
            TestCaseModel.module_id.is_(None),
            TestCaseModel.is_deleted == False,  # noqa: E712
        )
        result = await self.auth.db.execute(stmt)
        return int(result.scalar() or 0)
