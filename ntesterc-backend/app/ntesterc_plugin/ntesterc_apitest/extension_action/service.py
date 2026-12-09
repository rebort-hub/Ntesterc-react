# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from .crud import ApiAutoExtensionActionCRUD
from .schema import (
    ApiAutoExtensionActionCreateSchema,
    ApiAutoExtensionActionOutSchema,
    ApiAutoExtensionActionQueryParam,
    ApiAutoExtensionActionUpdateSchema,
)


class ApiAutoExtensionActionService:
    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoExtensionActionOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_list_service(
        cls, auth: AuthSchema, search: ApiAutoExtensionActionQueryParam | None = None
    ) -> list[dict]:
        rows = await ApiAutoExtensionActionCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
        )
        return [cls._out(row) for row in rows]

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoExtensionActionCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="扩展动作不存在")
        return cls._out(obj)

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoExtensionActionCreateSchema) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=data.project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        exist = await ApiAutoExtensionActionCRUD(auth).get_by_name(data.project_id, data.name)
        if exist:
            raise CustomException(msg="同项目下扩展动作名称已存在")
        obj = await ApiAutoExtensionActionCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建扩展动作失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoExtensionActionUpdateSchema) -> dict:
        exist = await ApiAutoExtensionActionCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="扩展动作不存在")
        other = await ApiAutoExtensionActionCRUD(auth).get_by_name(data.project_id, data.name)
        if other and other.id != id:
            raise CustomException(msg="同项目下扩展动作名称已存在")
        obj = await ApiAutoExtensionActionCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新扩展动作失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoExtensionActionCRUD(auth).delete_obj_crud(ids=ids)
