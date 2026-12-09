# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from .crud import ApiAutoRunLogCRUD
from .schema import (
    ApiAutoRunLogCreateSchema,
    ApiAutoRunLogOutSchema,
    ApiAutoRunLogQueryParam,
    ApiAutoRunLogUpdateSchema,
)


class ApiAutoRunLogService:
    """执行记录服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoRunLogOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project_exists(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoRunLogCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="执行记录不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoRunLogQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> list[dict]:
        order = order_by or [{"id": "desc"}]
        search_dict = search.__dict__ if search else {}
        limit = search_dict.pop("_limit", None) if search else None
        if limit is not None:
            limit = max(1, min(int(limit), 500))
        obj_list = await ApiAutoRunLogCRUD(auth).get_obj_list_crud(
            search=search_dict,
            order_by=order,
            limit=limit,
        )
        return [cls._out(o) for o in obj_list]

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: ApiAutoRunLogQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"id": "desc"}]
        search_dict = search.__dict__ if search else {}
        search_dict.pop("_limit", None)
        result = await ApiAutoRunLogCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search_dict,
            out_schema=ApiAutoRunLogOutSchema,
        )
        result["items"] = [
            ApiAutoRunLogOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoRunLogCreateSchema) -> dict:
        await cls._ensure_project_exists(auth, data.project_id)
        obj = await ApiAutoRunLogCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建执行记录失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoRunLogUpdateSchema) -> dict:
        exist = await ApiAutoRunLogCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="执行记录不存在")
        obj = await ApiAutoRunLogCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新执行记录失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoRunLogCRUD(auth).delete_obj_crud(ids=ids)
