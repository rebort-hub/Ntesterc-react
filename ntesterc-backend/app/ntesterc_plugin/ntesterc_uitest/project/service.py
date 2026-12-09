# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import UiProjectCRUD
from .schema import (
    UiProjectCreateSchema,
    UiProjectOutSchema,
    UiProjectQueryParam,
    UiProjectUpdateSchema,
)


class UiProjectService:
    """UI项目服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return UiProjectOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await UiProjectCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="UI项目不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: UiProjectQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await UiProjectCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=UiProjectOutSchema,
        )
        result["items"] = [
            UiProjectOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: UiProjectCreateSchema) -> dict:

        exist = await UiProjectCRUD(auth).get(code=data.code)
        if exist:
            raise CustomException(msg="编码已存在")

        obj = await UiProjectCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建UI项目失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: UiProjectUpdateSchema) -> dict:
        exist = await UiProjectCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="UI项目不存在")
        obj = await UiProjectCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新UI项目失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await UiProjectCRUD(auth).delete_obj_crud(ids=ids)
