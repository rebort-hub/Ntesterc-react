# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from sqlalchemy import delete, select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from ..defect.model import DefectModel
from ..test_case.model import TestCaseModel
from .model import TestPlanCaseModel, TestPlanModel
from .schema import TestPlanCreateSchema, TestPlanUpdateSchema


class TestPlanCRUD(CRUDBase[TestPlanModel, TestPlanCreateSchema, TestPlanUpdateSchema]):
    """测试计划数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=TestPlanModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> TestPlanModel | None:
        return await self.get(id=id, preload=preload)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[TestPlanModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)

    async def create_obj_crud(self, data: TestPlanCreateSchema) -> TestPlanModel | None:
        return await self.create(data=data)

    async def update_obj_crud(self, id: int, data: TestPlanUpdateSchema) -> TestPlanModel | None:
        return await self.update(id=id, data=data)

    async def delete_obj_crud(self, ids: list[int]) -> None:
        await self.delete(ids=ids)

    async def list_plan_cases_crud(self, test_plan_id: int) -> Sequence[TestCaseModel]:
        sql = (
            select(TestCaseModel)
            .join(TestPlanCaseModel, TestPlanCaseModel.test_case_id == TestCaseModel.id)
            .where(
                TestPlanCaseModel.test_plan_id == test_plan_id,
                TestPlanCaseModel.is_deleted == False,  # noqa: E712
                TestCaseModel.is_deleted == False,  # noqa: E712
            )
            .order_by(TestPlanCaseModel.sort_order.asc(), TestCaseModel.id.asc())
        )
        result = await self.auth.db.execute(sql)
        return result.scalars().all()

    async def list_plan_defects_crud(self, test_plan_id: int) -> Sequence[DefectModel]:
        sql = (
            select(DefectModel)
            .where(
                DefectModel.test_plan_id == test_plan_id,
                DefectModel.is_deleted == False,  # noqa: E712
            )
            .order_by(DefectModel.updated_time.desc())
        )
        result = await self.auth.db.execute(sql)
        return result.scalars().all()

    async def bind_cases_crud(self, test_plan_id: int, test_case_ids: list[int]) -> int:
        bound = 0
        for idx, case_id in enumerate(test_case_ids):
            sql = select(TestPlanCaseModel).where(
                TestPlanCaseModel.test_plan_id == test_plan_id,
                TestPlanCaseModel.test_case_id == case_id,
                TestPlanCaseModel.is_deleted == False,  # noqa: E712
            )
            result = await self.auth.db.execute(sql)
            if result.scalars().first():
                continue
            link = TestPlanCaseModel(
                test_plan_id=test_plan_id,
                test_case_id=case_id,
                sort_order=idx,
            )
            self.auth.db.add(link)
            bound += 1
        await self.auth.db.flush()
        return bound

    async def unbind_cases_crud(self, test_plan_id: int, test_case_ids: list[int]) -> None:
        sql = delete(TestPlanCaseModel).where(
            TestPlanCaseModel.test_plan_id == test_plan_id,
            TestPlanCaseModel.test_case_id.in_(test_case_ids),
        )
        await self.auth.db.execute(sql)
        await self.auth.db.flush()
