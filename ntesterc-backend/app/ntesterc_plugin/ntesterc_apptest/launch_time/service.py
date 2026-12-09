# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import AppLaunchTimeCRUD
from .schema import (
    AppLaunchTimeCreateSchema,
    AppLaunchTimeOutSchema,
    AppLaunchTimeQueryParam,
    AppLaunchTimeUpdateSchema,
)


class AppLaunchTimeService:
    """启动耗时记录服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return AppLaunchTimeOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppLaunchTimeCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="启动耗时记录不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppLaunchTimeQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await AppLaunchTimeCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppLaunchTimeOutSchema,
        )
        result["items"] = [
            AppLaunchTimeOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppLaunchTimeCreateSchema) -> dict:

        obj = await AppLaunchTimeCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建启动耗时记录失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppLaunchTimeUpdateSchema) -> dict:
        exist = await AppLaunchTimeCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="启动耗时记录不存在")
        obj = await AppLaunchTimeCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新启动耗时记录失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await AppLaunchTimeCRUD(auth).delete_obj_crud(ids=ids)
