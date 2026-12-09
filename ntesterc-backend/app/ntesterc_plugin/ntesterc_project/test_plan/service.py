# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..defect.schema import DefectOutSchema
from ..test_case.schema import TestCaseOutSchema
from .crud import TestPlanCRUD
from .schema import (
    TestPlanBindCasesSchema,
    TestPlanCreateSchema,
    TestPlanDetailOutSchema,
    TestPlanOutSchema,
    TestPlanQueryParam,
    TestPlanUpdateSchema,
)


class TestPlanService:
    """测试计划服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return TestPlanOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        crud = TestPlanCRUD(auth)
        obj = await crud.get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="测试计划不存在")
        cases = await crud.list_plan_cases_crud(test_plan_id=id)
        defects = await crud.list_plan_defects_crud(test_plan_id=id)
        detail = TestPlanDetailOutSchema.model_validate(obj).model_dump()
        detail["test_cases"] = [
            TestCaseOutSchema.model_validate(c).model_dump() for c in cases
        ]
        detail["defects"] = [DefectOutSchema.model_validate(d).model_dump() for d in defects]
        return detail

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: TestPlanQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await TestPlanCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=TestPlanOutSchema,
        )
        result["items"] = [
            TestPlanOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: TestPlanCreateSchema) -> dict:
        exist = await TestPlanCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="同一项目下测试计划编码已存在")
        obj = await TestPlanCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建测试计划失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: TestPlanUpdateSchema) -> dict:
        exist = await TestPlanCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="测试计划不存在")
        other = await TestPlanCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下测试计划编码已存在")
        obj = await TestPlanCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新测试计划失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await TestPlanCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def bind_cases_service(
        cls, auth: AuthSchema, id: int, data: TestPlanBindCasesSchema
    ) -> dict:
        crud = TestPlanCRUD(auth)
        plan = await crud.get_obj_by_id_crud(id=id)
        if not plan:
            raise CustomException(msg="测试计划不存在")
        bound = await crud.bind_cases_crud(test_plan_id=id, test_case_ids=data.test_case_ids)
        return {"bound_count": bound, "test_plan_id": id}

    @classmethod
    async def unbind_cases_service(
        cls, auth: AuthSchema, id: int, data: TestPlanBindCasesSchema
    ) -> None:
        crud = TestPlanCRUD(auth)
        plan = await crud.get_obj_by_id_crud(id=id)
        if not plan:
            raise CustomException(msg="测试计划不存在")
        await crud.unbind_cases_crud(test_plan_id=id, test_case_ids=data.test_case_ids)

    @classmethod
    async def list_cases_service(cls, auth: AuthSchema, id: int) -> list[dict]:
        crud = TestPlanCRUD(auth)
        plan = await crud.get_obj_by_id_crud(id=id)
        if not plan:
            raise CustomException(msg="测试计划不存在")
        cases = await crud.list_plan_cases_crud(test_plan_id=id)
        return [TestCaseOutSchema.model_validate(c).model_dump() for c in cases]

    @classmethod
    async def list_defects_service(cls, auth: AuthSchema, id: int) -> list[dict]:
        crud = TestPlanCRUD(auth)
        plan = await crud.get_obj_by_id_crud(id=id)
        if not plan:
            raise CustomException(msg="测试计划不存在")
        defects = await crud.list_plan_defects_crud(test_plan_id=id)
        return [DefectOutSchema.model_validate(d).model_dump() for d in defects]
