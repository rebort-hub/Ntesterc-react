# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import ProjectCRUD
from .schema import (
    ProjectCreateSchema,
    ProjectOutSchema,
    ProjectQueryParam,
    ProjectUpdateSchema,
)


class ProjectService:
    """项目服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ProjectOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ProjectCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="项目不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: ProjectQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"sort_order": "asc"}, {"id": "asc"}]
        result = await ProjectCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=ProjectOutSchema,
        )
        result["items"] = [
            ProjectOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ProjectCreateSchema) -> dict:
        exist = await ProjectCRUD(auth).get(code=data.code)
        if exist:
            raise CustomException(msg="项目编码已存在")
        obj = await ProjectCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建项目失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ProjectUpdateSchema) -> dict:
        exist = await ProjectCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="项目不存在")
        other = await ProjectCRUD(auth).get(code=data.code)
        if other and other.id != id:
            raise CustomException(msg="项目编码已存在")
        obj = await ProjectCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新项目失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ProjectCRUD(auth).delete_obj_crud(ids=ids)
