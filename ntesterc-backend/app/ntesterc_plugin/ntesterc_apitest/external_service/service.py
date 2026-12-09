# @author: ntesterc

import uuid
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from .crud import ApiAutoExternalServiceCRUD
from .schema import (
    ApiAutoExternalServiceCreateSchema,
    ApiAutoExternalServiceOutSchema,
    ApiAutoExternalServiceQueryParam,
    ApiAutoExternalServiceUpdateSchema,
)


class ApiAutoExternalServiceService:
    """外部服务业务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoExternalServiceOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoExternalServiceCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="外部服务不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoExternalServiceQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> list[dict]:
        order = order_by or [{"updated_time": "desc"}]
        rows = await ApiAutoExternalServiceCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=order,
        )
        return [cls._out(row) for row in rows]

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoExternalServiceCreateSchema) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=data.project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        create_data = data.model_copy()
        if not create_data.code:
            create_data.code = f"EXT-{uuid.uuid4().hex[:8]}"
        exist = await ApiAutoExternalServiceCRUD(auth).get(project_id=data.project_id, code=create_data.code)
        if exist:
            raise CustomException(msg="同一项目下外部服务编码已存在")
        obj = await ApiAutoExternalServiceCRUD(auth).create_obj_crud(data=create_data)
        if not obj:
            raise CustomException(msg="创建外部服务失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoExternalServiceUpdateSchema) -> dict:
        exist = await ApiAutoExternalServiceCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="外部服务不存在")
        if data.code:
            other = await ApiAutoExternalServiceCRUD(auth).get(project_id=data.project_id, code=data.code)
            if other and other.id != id:
                raise CustomException(msg="同一项目下外部服务编码已存在")
        obj = await ApiAutoExternalServiceCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新外部服务失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoExternalServiceCRUD(auth).delete_obj_crud(ids=ids)
