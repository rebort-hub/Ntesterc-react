# @author: ntesterc

from typing import Any

from sqlalchemy import update

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from .crud import ApiAutoEnvironmentCRUD
from .model import ApiAutoEnvironmentModel
from .schema import (
    ApiAutoEnvironmentCreateSchema,
    ApiAutoEnvironmentOutSchema,
    ApiAutoEnvironmentQueryParam,
    ApiAutoEnvironmentUpdateSchema,
)


class ApiAutoEnvironmentService:
    """运行环境服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoEnvironmentOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project_exists(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def _unset_other_current(
        cls, auth: AuthSchema, project_id: int, exclude_id: int | None = None
    ) -> None:
        sql = (
            update(ApiAutoEnvironmentModel)
            .where(
                ApiAutoEnvironmentModel.project_id == project_id,
                ApiAutoEnvironmentModel.is_current == True,  # noqa: E712
                ApiAutoEnvironmentModel.is_deleted == False,  # noqa: E712
            )
            .values(is_current=False)
        )
        if exclude_id is not None:
            sql = sql.where(ApiAutoEnvironmentModel.id != exclude_id)
        await auth.db.execute(sql)

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoEnvironmentCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="环境不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoEnvironmentQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> list[dict]:
        order = order_by or [{"sort_order": "asc"}, {"updated_time": "desc"}]
        obj_list = await ApiAutoEnvironmentCRUD(auth).get_obj_list_crud(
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
        search: ApiAutoEnvironmentQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"sort_order": "asc"}, {"updated_time": "desc"}]
        result = await ApiAutoEnvironmentCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=ApiAutoEnvironmentOutSchema,
        )
        result["items"] = [
            ApiAutoEnvironmentOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoEnvironmentCreateSchema) -> dict:
        await cls._ensure_project_exists(auth, data.project_id)
        exist = await ApiAutoEnvironmentCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="同一项目下环境编码已存在")
        if data.is_current:
            await cls._unset_other_current(auth, data.project_id)
        obj = await ApiAutoEnvironmentCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建环境失败")
        return cls._out(obj)

    @classmethod
    async def update_service(
        cls, auth: AuthSchema, id: int, data: ApiAutoEnvironmentUpdateSchema
    ) -> dict:
        exist = await ApiAutoEnvironmentCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="环境不存在")
        await cls._ensure_project_exists(auth, data.project_id)
        other = await ApiAutoEnvironmentCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下环境编码已存在")
        if data.is_current:
            await cls._unset_other_current(auth, data.project_id, exclude_id=id)
        obj = await ApiAutoEnvironmentCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新环境失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoEnvironmentCRUD(auth).delete_obj_crud(ids=ids)
