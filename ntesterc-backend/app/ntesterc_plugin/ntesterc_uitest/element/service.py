# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import UiElementCRUD, UiElementPageCRUD
from .schema import (
    UiElementCreateSchema,
    UiElementOutSchema,
    UiElementPageCreateSchema,
    UiElementPageOutSchema,
    UiElementPageTreeNodeSchema,
    UiElementPageUpdateSchema,
    UiElementQueryParam,
    UiElementUpdateSchema,
)


class UiElementService:
    @staticmethod
    def _page_out(obj: Any, *, element_count: int = 0) -> dict:
        data = UiElementPageOutSchema.model_validate(obj).model_dump()
        data["element_count"] = element_count
        return data

    @staticmethod
    def _element_out(obj: Any) -> dict:
        return UiElementOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_page_tree_service(cls, auth: AuthSchema, project_id: int) -> list[dict]:
        rows = await UiElementPageCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"sort_order": "asc"}, {"id": "asc"}],
        )
        counts = await UiElementPageCRUD(auth).count_elements_by_page_ids([row.id for row in rows])
        nodes: dict[int, dict] = {}
        for row in rows:
            nodes[row.id] = {
                "id": row.id,
                "project_id": row.project_id,
                "parent_id": row.parent_id,
                "name": row.name,
                "sort_order": row.sort_order,
                "element_count": counts.get(row.id, 0),
                "children": [],
            }
        roots: list[dict] = []
        for node in nodes.values():
            parent_id = node["parent_id"]
            if parent_id and parent_id in nodes:
                nodes[parent_id]["children"].append(node)
            else:
                roots.append(node)
        return [UiElementPageTreeNodeSchema.model_validate(item).model_dump() for item in roots]

    @classmethod
    async def create_page_service(cls, auth: AuthSchema, data: UiElementPageCreateSchema) -> dict:
        if data.parent_id:
            parent = await UiElementPageCRUD(auth).get_obj_by_id_crud(id=data.parent_id)
            if not parent or parent.project_id != data.project_id:
                raise CustomException(msg="父页面不存在")
        obj = await UiElementPageCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建页面失败")
        return cls._page_out(obj)

    @classmethod
    async def update_page_service(cls, auth: AuthSchema, id: int, data: UiElementPageUpdateSchema) -> dict:
        exist = await UiElementPageCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="页面不存在")
        if data.parent_id == id:
            raise CustomException(msg="父页面不能是自己")
        obj = await UiElementPageCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新页面失败")
        counts = await UiElementPageCRUD(auth).count_elements_by_page_ids([obj.id])
        return cls._page_out(obj, element_count=counts.get(obj.id, 0))

    @classmethod
    async def delete_page_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await UiElementPageCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def get_element_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: UiElementQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await UiElementCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=UiElementOutSchema,
        )
        result["items"] = [cls._element_out(item) for item in result["items"]]
        return result

    @classmethod
    async def get_element_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await UiElementCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="元素不存在")
        return cls._element_out(obj)

    @classmethod
    async def create_element_service(cls, auth: AuthSchema, data: UiElementCreateSchema) -> dict:
        payload = data
        if data.page_id:
            page = await UiElementPageCRUD(auth).get_obj_by_id_crud(id=data.page_id)
            if not page or page.project_id != data.project_id:
                raise CustomException(msg="所属页面不存在")
            if not data.page_name:
                payload = data.model_copy(update={"page_name": page.name})
        obj = await UiElementCRUD(auth).create_obj_crud(data=payload)
        if not obj:
            raise CustomException(msg="创建元素失败")
        return cls._element_out(obj)

    @classmethod
    async def update_element_service(cls, auth: AuthSchema, id: int, data: UiElementUpdateSchema) -> dict:
        exist = await UiElementCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="元素不存在")
        payload = data
        if data.page_id:
            page = await UiElementPageCRUD(auth).get_obj_by_id_crud(id=data.page_id)
            if not page or page.project_id != data.project_id:
                raise CustomException(msg="所属页面不存在")
            if not data.page_name:
                payload = data.model_copy(update={"page_name": page.name})
        obj = await UiElementCRUD(auth).update_obj_crud(id=id, data=payload)
        if not obj:
            raise CustomException(msg="更新元素失败")
        return cls._element_out(obj)

    @classmethod
    async def delete_element_service(cls, auth: AuthSchema, ids: list[int], *, permanent: bool = False) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        if permanent:
            await UiElementCRUD(auth).delete_obj_crud(ids=ids)
            return
        await UiElementCRUD(auth).recycle_obj_crud(ids=ids)

    @classmethod
    async def restore_element_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await UiElementCRUD(auth).restore_obj_crud(id=id)
        if not obj:
            raise CustomException(msg="元素不存在或不在回收站")
        return cls._element_out(obj)

    @classmethod
    async def list_options_service(cls, auth: AuthSchema, project_id: int) -> list[dict]:
        """编排下拉：返回启用中的元素简要列表。"""
        rows = await UiElementCRUD(auth).list(
            search={
                "project_id": ("eq", project_id),
                "is_recycled": ("eq", False),
                "element_status": ("eq", "enabled"),
            },
            order_by=[{"name": "asc"}],
        )
        return [
            {
                "id": row.id,
                "name": row.name,
                "page_name": row.page_name,
                "locator_strategy": row.locator_strategy,
                "locator_value": row.locator_value,
                "element_type": row.element_type,
            }
            for row in rows
        ]
