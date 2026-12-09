# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import RequirementCRUD
from .schema import (
    RequirementCreateSchema,
    RequirementOutSchema,
    RequirementQueryParam,
    RequirementUpdateSchema,
)


class RequirementService:
    """需求服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return RequirementOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await RequirementCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="需求不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: RequirementQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"sort_order": "asc"}, {"id": "asc"}]
        result = await RequirementCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=RequirementOutSchema,
        )
        result["items"] = [
            RequirementOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: RequirementCreateSchema) -> dict:
        exist = await RequirementCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="同一项目下需求编码已存在")
        obj = await RequirementCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建需求失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: RequirementUpdateSchema) -> dict:
        exist = await RequirementCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="需求不存在")
        other = await RequirementCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下需求编码已存在")
        obj = await RequirementCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新需求失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await RequirementCRUD(auth).delete_obj_crud(ids=ids)
