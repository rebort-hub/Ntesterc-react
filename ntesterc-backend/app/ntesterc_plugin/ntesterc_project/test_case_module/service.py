# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import TestCaseModuleCRUD
from .schema import (
    TestCaseModuleCreateSchema,
    TestCaseModuleOutSchema,
    TestCaseModuleQueryParam,
    TestCaseModuleTreeNodeSchema,
    TestCaseModuleTreeSummarySchema,
    TestCaseModuleUpdateSchema,
)


class TestCaseModuleService:
    """测试用例模块服务层"""

    @staticmethod
    def _out(obj: Any, *, case_count: int = 0) -> dict:
        data = TestCaseModuleOutSchema.model_validate(obj).model_dump()
        data["case_count"] = case_count
        return data

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await TestCaseModuleCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="用例模块不存在")
        counts = await TestCaseModuleCRUD(auth).count_cases_by_module_ids([obj.id])
        return cls._out(obj, case_count=counts.get(obj.id, 0))

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: TestCaseModuleQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"sort_order": "asc"}, {"updated_time": "desc"}]
        result = await TestCaseModuleCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=TestCaseModuleOutSchema,
        )
        module_ids = [int(item["id"]) for item in result["items"]]
        counts = await TestCaseModuleCRUD(auth).count_cases_by_module_ids(module_ids)
        result["items"] = [
            {**item, "case_count": counts.get(int(item["id"]), 0)} for item in result["items"]
        ]
        return result

    @classmethod
    async def get_tree_service(cls, auth: AuthSchema, project_id: int) -> dict:
        crud = TestCaseModuleCRUD(auth)
        rows = await crud.get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"sort_order": "asc"}, {"id": "asc"}],
        )
        counts = await crud.count_cases_by_module_ids([row.id for row in rows])
        nodes: dict[int, dict] = {}
        for row in rows:
            nodes[row.id] = {
                "id": row.id,
                "project_id": row.project_id,
                "parent_id": row.parent_id,
                "name": row.name,
                "sort_order": row.sort_order,
                "case_count": counts.get(row.id, 0),
                "children": [],
            }
        roots: list[dict] = []
        for node in nodes.values():
            parent_id = node["parent_id"]
            if parent_id and parent_id in nodes:
                nodes[parent_id]["children"].append(node)
            else:
                roots.append(node)
        tree = [TestCaseModuleTreeNodeSchema.model_validate(item).model_dump() for item in roots]
        summary = TestCaseModuleTreeSummarySchema(
            tree=tree,
            total_cases=await crud.count_project_cases(project_id),
            ungrouped_cases=await crud.count_ungrouped_cases(project_id),
        )
        return summary.model_dump()

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: TestCaseModuleCreateSchema) -> dict:
        if data.parent_id:
            parent = await TestCaseModuleCRUD(auth).get_obj_by_id_crud(id=data.parent_id)
            if not parent or parent.project_id != data.project_id:
                raise CustomException(msg="父模块不存在")
        obj = await TestCaseModuleCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建用例模块失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: TestCaseModuleUpdateSchema) -> dict:
        exist = await TestCaseModuleCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="用例模块不存在")
        if data.parent_id == id:
            raise CustomException(msg="父模块不能是自己")
        if data.parent_id:
            parent = await TestCaseModuleCRUD(auth).get_obj_by_id_crud(id=data.parent_id)
            if not parent or parent.project_id != data.project_id:
                raise CustomException(msg="父模块不存在")
        obj = await TestCaseModuleCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新用例模块失败")
        counts = await TestCaseModuleCRUD(auth).count_cases_by_module_ids([obj.id])
        return cls._out(obj, case_count=counts.get(obj.id, 0))

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await TestCaseModuleCRUD(auth).delete_obj_crud(ids=ids)
