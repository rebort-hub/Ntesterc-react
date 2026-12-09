# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import AppCaseSuiteCRUD
from .schema import (
    AppCaseSuiteCreateSchema,
    AppCaseSuiteOutSchema,
    AppCaseSuiteQueryParam,
    AppCaseSuiteTreeNodeSchema,
    AppCaseSuiteUpdateSchema,
)


class AppCaseSuiteService:
    """APP用例集服务层"""

    @staticmethod
    def _out(obj: Any, *, case_count: int = 0) -> dict:
        data = AppCaseSuiteOutSchema.model_validate(obj).model_dump()
        data["case_count"] = case_count
        return data

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppCaseSuiteCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="用例集不存在")
        counts = await AppCaseSuiteCRUD(auth).count_cases_by_suite_ids([obj.id])
        return cls._out(obj, case_count=counts.get(obj.id, 0))

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppCaseSuiteQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"sort_order": "asc"}, {"updated_time": "desc"}]
        result = await AppCaseSuiteCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppCaseSuiteOutSchema,
        )
        suite_ids = [int(item["id"]) for item in result["items"]]
        counts = await AppCaseSuiteCRUD(auth).count_cases_by_suite_ids(suite_ids)
        result["items"] = [
            {**item, "case_count": counts.get(int(item["id"]), 0)} for item in result["items"]
        ]
        return result

    @classmethod
    async def get_tree_service(cls, auth: AuthSchema, project_id: int) -> list[dict]:
        rows = await AppCaseSuiteCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"sort_order": "asc"}, {"id": "asc"}],
        )
        counts = await AppCaseSuiteCRUD(auth).count_cases_by_suite_ids([row.id for row in rows])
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
        return [AppCaseSuiteTreeNodeSchema.model_validate(item).model_dump() for item in roots]

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppCaseSuiteCreateSchema) -> dict:
        if data.parent_id:
            parent = await AppCaseSuiteCRUD(auth).get_obj_by_id_crud(id=data.parent_id)
            if not parent or parent.project_id != data.project_id:
                raise CustomException(msg="父用例集不存在")
        obj = await AppCaseSuiteCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建用例集失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppCaseSuiteUpdateSchema) -> dict:
        exist = await AppCaseSuiteCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="用例集不存在")
        if data.parent_id == id:
            raise CustomException(msg="父用例集不能是自己")
        if data.parent_id:
            parent = await AppCaseSuiteCRUD(auth).get_obj_by_id_crud(id=data.parent_id)
            if not parent or parent.project_id != data.project_id:
                raise CustomException(msg="父用例集不存在")
        obj = await AppCaseSuiteCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新用例集失败")
        counts = await AppCaseSuiteCRUD(auth).count_cases_by_suite_ids([obj.id])
        return cls._out(obj, case_count=counts.get(obj.id, 0))

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await AppCaseSuiteCRUD(auth).delete_obj_crud(ids=ids)
