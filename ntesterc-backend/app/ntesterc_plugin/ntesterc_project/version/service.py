# @author: ntesterc

from typing import Any

from sqlalchemy import update

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import VersionCRUD
from .model import VersionModel
from .schema import (
    VersionCreateSchema,
    VersionOutSchema,
    VersionQueryParam,
    VersionUpdateSchema,
)


class VersionService:
    """版本服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return VersionOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _unset_other_current(cls, auth: AuthSchema, project_id: int, exclude_id: int | None = None) -> None:
        sql = (
            update(VersionModel)
            .where(
                VersionModel.project_id == project_id,
                VersionModel.is_current == True,  # noqa: E712
                VersionModel.is_deleted == False,  # noqa: E712
            )
            .values(is_current=False)
        )
        if exclude_id is not None:
            sql = sql.where(VersionModel.id != exclude_id)
        await auth.db.execute(sql)

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await VersionCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="版本不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: VersionQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await VersionCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=VersionOutSchema,
        )
        result["items"] = [
            VersionOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: VersionCreateSchema) -> dict:
        exist = await VersionCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="同一项目下版本号已存在")
        if data.is_current:
            await cls._unset_other_current(auth, data.project_id)
        obj = await VersionCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建版本失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: VersionUpdateSchema) -> dict:
        exist = await VersionCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="版本不存在")
        other = await VersionCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下版本号已存在")
        if data.is_current:
            await cls._unset_other_current(auth, data.project_id, exclude_id=id)
        obj = await VersionCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新版本失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await VersionCRUD(auth).delete_obj_crud(ids=ids)
