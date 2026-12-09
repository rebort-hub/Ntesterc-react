# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from .crud import ApiAutoFolderCRUD
from .schema import (
    ApiAutoFolderCreateSchema,
    ApiAutoFolderOutSchema,
    ApiAutoFolderQueryParam,
    ApiAutoFolderTreeNodeSchema,
    ApiAutoFolderUpdateSchema,
)


class ApiAutoFolderService:
    """接口目录服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoFolderOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project_exists(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def _ensure_parent_valid(
        cls,
        auth: AuthSchema,
        project_id: int,
        parent_id: int | None,
        exclude_id: int | None = None,
    ) -> None:
        if parent_id is None:
            return
        if exclude_id is not None and parent_id == exclude_id:
            raise CustomException(msg="父目录不能为自身")
        parent = await ApiAutoFolderCRUD(auth).get_obj_by_id_crud(id=parent_id)
        if not parent:
            raise CustomException(msg="父目录不存在")
        if parent.project_id != project_id:
            raise CustomException(msg="父目录不属于当前项目")

    @classmethod
    def _build_tree(cls, nodes: list[dict]) -> list[dict]:
        by_parent: dict[int | None, list[dict]] = {}
        for node in nodes:
            by_parent.setdefault(node.get("parent_id"), []).append(node)
        for items in by_parent.values():
            items.sort(key=lambda x: (x.get("sort_order", 0), x.get("id", 0)))

        def attach(parent_id: int | None) -> list[dict]:
            result: list[dict] = []
            for item in by_parent.get(parent_id, []):
                tree_node = {**item, "children": attach(item["id"])}
                result.append(tree_node)
            return result

        return attach(None)

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoFolderCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="目录不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoFolderQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> list[dict]:
        order = order_by or [{"sort_order": "asc"}, {"updated_time": "desc"}]
        obj_list = await ApiAutoFolderCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=order,
        )
        return [cls._out(o) for o in obj_list]

    @classmethod
    async def get_tree_service(cls, auth: AuthSchema, project_id: int) -> list[dict]:
        await cls._ensure_project_exists(auth, project_id)
        obj_list = await ApiAutoFolderCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"sort_order": "asc"}, {"id": "asc"}],
        )
        flat = [cls._out(o) for o in obj_list]
        tree = cls._build_tree(flat)
        return [ApiAutoFolderTreeNodeSchema.model_validate(n).model_dump() for n in tree]

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: ApiAutoFolderQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"sort_order": "asc"}, {"updated_time": "desc"}]
        result = await ApiAutoFolderCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=ApiAutoFolderOutSchema,
        )
        result["items"] = [
            ApiAutoFolderOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoFolderCreateSchema) -> dict:
        await cls._ensure_project_exists(auth, data.project_id)
        await cls._ensure_parent_valid(auth, data.project_id, data.parent_id)
        exist = await ApiAutoFolderCRUD(auth).get(
            project_id=data.project_id, parent_id=data.parent_id, name=data.name
        )
        if exist:
            raise CustomException(msg="同一层级下目录名称已存在")
        obj = await ApiAutoFolderCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建目录失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoFolderUpdateSchema) -> dict:
        exist = await ApiAutoFolderCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="目录不存在")
        await cls._ensure_project_exists(auth, data.project_id)
        await cls._ensure_parent_valid(auth, data.project_id, data.parent_id, exclude_id=id)
        other = await ApiAutoFolderCRUD(auth).get(
            project_id=data.project_id, parent_id=data.parent_id, name=data.name
        )
        if other and other.id != id:
            raise CustomException(msg="同一层级下目录名称已存在")
        obj = await ApiAutoFolderCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新目录失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoFolderCRUD(auth).delete_obj_crud(ids=ids)
