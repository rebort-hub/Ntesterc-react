# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from .crud import ApiAutoServiceProfileCRUD
from .schema import (
    ApiAutoServiceProfileCreateSchema,
    ApiAutoServiceProfileOutSchema,
    ApiAutoServiceProfileQueryParam,
    ApiAutoServiceProfileUpdateSchema,
)


class ApiAutoServiceProfileService:
    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoServiceProfileOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_list_service(
        cls, auth: AuthSchema, search: ApiAutoServiceProfileQueryParam | None = None
    ) -> list[dict]:
        rows = await ApiAutoServiceProfileCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
        )
        return [cls._out(row) for row in rows]

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoServiceProfileCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="服务环境配置不存在")
        return cls._out(obj)

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoServiceProfileCreateSchema) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=data.project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        obj = await ApiAutoServiceProfileCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建服务环境配置失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoServiceProfileUpdateSchema) -> dict:
        exist = await ApiAutoServiceProfileCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="服务环境配置不存在")
        obj = await ApiAutoServiceProfileCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新服务环境配置失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoServiceProfileCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def test_connection_service(cls, auth: AuthSchema, id: int) -> dict:
        from ..engine.service_connector import exec_redis, query_db

        obj = await ApiAutoServiceProfileCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="服务环境配置不存在")
        if obj.profile_type == "redis":
            result = await exec_redis(auth, project_id=obj.project_id, profile_id=id, command="PING")
            return {"ok": result.get("result") == "PONG" or result.get("result") is True, "detail": result}
        result = await query_db(auth, project_id=obj.project_id, profile_id=id, sql="SELECT 1 AS ok", fetch="one")
        return {"ok": True, "detail": result}
