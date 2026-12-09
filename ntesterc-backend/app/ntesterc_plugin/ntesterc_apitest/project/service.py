# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import ApiAutoProjectCRUD
from .global_config_model import ApiAutoGlobalConfigModel
from .schema import (
    ApiAutoGlobalBundleOutSchema,
    ApiAutoGlobalBundleUpdateSchema,
    ApiAutoProjectCreateSchema,
    ApiAutoProjectOutSchema,
    ApiAutoProjectQueryParam,
    ApiAutoProjectUpdateSchema,
)


class ApiAutoProjectService:
    """接口自动化项目服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoProjectOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="项目不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoProjectQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> list[dict]:
        order = order_by or [{"sort_order": "asc"}, {"updated_time": "desc"}]
        obj_list = await ApiAutoProjectCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=order,
        )
        return [cls._out(o) for o in obj_list]

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: ApiAutoProjectQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"sort_order": "asc"}, {"updated_time": "desc"}]
        result = await ApiAutoProjectCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=ApiAutoProjectOutSchema,
        )
        result["items"] = [
            ApiAutoProjectOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoProjectCreateSchema) -> dict:
        exist = await ApiAutoProjectCRUD(auth).get(code=data.code)
        if exist:
            raise CustomException(msg="项目编码已存在")
        obj = await ApiAutoProjectCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建项目失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoProjectUpdateSchema) -> dict:
        exist = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="项目不存在")
        other = await ApiAutoProjectCRUD(auth).get(code=data.code)
        if other and other.id != id:
            raise CustomException(msg="项目编码已存在")
        obj = await ApiAutoProjectCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新项目失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoProjectCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def _get_or_create_global_config(cls, auth: AuthSchema, project_id: int) -> ApiAutoGlobalConfigModel:
        from sqlalchemy import select

        sql = select(ApiAutoGlobalConfigModel).where(
            ApiAutoGlobalConfigModel.project_id == project_id,
            ApiAutoGlobalConfigModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        row = result.scalar_one_or_none()
        if row:
            return row
        row = ApiAutoGlobalConfigModel(project_id=project_id, variables=[], texts=[], settings={})
        auth.db.add(row)
        await auth.db.flush()
        return row

    @classmethod
    async def get_global_bundle_service(cls, auth: AuthSchema, project_id: int) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        row = await cls._get_or_create_global_config(auth, project_id)
        return ApiAutoGlobalBundleOutSchema.model_validate(row).model_dump()

    @classmethod
    async def put_global_bundle_service(
        cls, auth: AuthSchema, project_id: int, data: ApiAutoGlobalBundleUpdateSchema
    ) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        row = await cls._get_or_create_global_config(auth, project_id)
        if data.variables is not None:
            row.variables = data.variables
        if data.texts is not None:
            row.texts = data.texts
        if data.settings is not None:
            row.settings = data.settings
        await auth.db.flush()
        return ApiAutoGlobalBundleOutSchema.model_validate(row).model_dump()
