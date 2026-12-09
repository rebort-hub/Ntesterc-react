# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import IterationCRUD
from .schema import (
    IterationCreateSchema,
    IterationOutSchema,
    IterationQueryParam,
    IterationUpdateSchema,
)


class IterationService:
    """迭代服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return IterationOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await IterationCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="迭代不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: IterationQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await IterationCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=IterationOutSchema,
        )
        result["items"] = [
            IterationOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: IterationCreateSchema) -> dict:
        exist = await IterationCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="同一项目下迭代编码已存在")
        obj = await IterationCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建迭代失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: IterationUpdateSchema) -> dict:
        exist = await IterationCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="迭代不存在")
        other = await IterationCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下迭代编码已存在")
        obj = await IterationCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新迭代失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await IterationCRUD(auth).delete_obj_crud(ids=ids)
