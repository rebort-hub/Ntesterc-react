# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import AppProjectCRUD
from .schema import (
    AppProjectCreateSchema,
    AppProjectOutSchema,
    AppProjectQueryParam,
    AppProjectUpdateSchema,
)


class AppProjectService:
    """APP项目服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return AppProjectOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppProjectCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="APP项目不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppProjectQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await AppProjectCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppProjectOutSchema,
        )
        result["items"] = [
            AppProjectOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppProjectCreateSchema) -> dict:

        exist = await AppProjectCRUD(auth).get(code=data.code)
        if exist:
            raise CustomException(msg="编码已存在")

        obj = await AppProjectCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建APP项目失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppProjectUpdateSchema) -> dict:
        exist = await AppProjectCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="APP项目不存在")
        other = await AppProjectCRUD(auth).get(code=data.code)
        if other and other.id != id:
            raise CustomException(msg="编码已存在")
        obj = await AppProjectCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新APP项目失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await AppProjectCRUD(auth).delete_obj_crud(ids=ids)
