# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import TestCaseCRUD
from .schema import (
    TestCaseCreateSchema,
    TestCaseOutSchema,
    TestCaseQueryParam,
    TestCaseUpdateSchema,
)


class TestCaseService:
    """测试用例服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return TestCaseOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await TestCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="测试用例不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: TestCaseQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await TestCaseCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=TestCaseOutSchema,
        )
        result["items"] = [
            TestCaseOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def _validate_module(cls, auth: AuthSchema, project_id: int, module_id: int | None) -> None:
        if not module_id:
            return
        from ..test_case_module.crud import TestCaseModuleCRUD

        module = await TestCaseModuleCRUD(auth).get_obj_by_id_crud(id=module_id)
        if not module or module.project_id != project_id:
            raise CustomException(msg="所属模块不存在")

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: TestCaseCreateSchema) -> dict:
        await cls._validate_module(auth, data.project_id, data.module_id)
        exist = await TestCaseCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="同一项目下测试用例编码已存在")
        obj = await TestCaseCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建测试用例失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: TestCaseUpdateSchema) -> dict:
        exist = await TestCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="测试用例不存在")
        await cls._validate_module(auth, data.project_id, data.module_id)
        other = await TestCaseCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下测试用例编码已存在")
        obj = await TestCaseCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新测试用例失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await TestCaseCRUD(auth).delete_obj_crud(ids=ids)
