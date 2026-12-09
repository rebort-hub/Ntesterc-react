# @author: ntesterc

import uuid
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from ..run_log.runtime_service import ApiAutoRuntimeService
from .crud import ApiAutoCollectionCRUD
from .schema import (
    ApiAutoCollectionCreateSchema,
    ApiAutoCollectionOutSchema,
    ApiAutoCollectionQueryParam,
    ApiAutoCollectionRunSchema,
    ApiAutoCollectionUpdateSchema,
)


class ApiAutoCollectionService:
    """场景集合服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoCollectionOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project_exists(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoCollectionCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="场景集合不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoCollectionQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> list[dict]:
        order = order_by or [{"updated_time": "desc"}]
        obj_list = await ApiAutoCollectionCRUD(auth).get_obj_list_crud(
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
        search: ApiAutoCollectionQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await ApiAutoCollectionCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=ApiAutoCollectionOutSchema,
        )
        result["items"] = [
            ApiAutoCollectionOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoCollectionCreateSchema) -> dict:
        await cls._ensure_project_exists(auth, data.project_id)
        create_data = data.model_copy()
        if create_data.code:
            exist = await ApiAutoCollectionCRUD(auth).get(project_id=data.project_id, code=create_data.code)
            if exist:
                raise CustomException(msg="同一项目下集合编码已存在")
        if not create_data.code:
            create_data.code = f"TMP-{uuid.uuid4().hex[:12]}"
        obj = await ApiAutoCollectionCRUD(auth).create_obj_crud(data=create_data)
        if not obj:
            raise CustomException(msg="创建场景集合失败")
        if data.code is None:
            code = f"COL-{data.project_id}-{obj.id:05d}"
            obj = await ApiAutoCollectionCRUD(auth).update_obj_crud(
                id=obj.id,
                data=ApiAutoCollectionUpdateSchema(**{**create_data.model_dump(), "code": code}),
            )
            if not obj:
                raise CustomException(msg="生成集合编码失败")
        return cls._out(obj)

    @classmethod
    async def update_service(
        cls, auth: AuthSchema, id: int, data: ApiAutoCollectionUpdateSchema
    ) -> dict:
        exist = await ApiAutoCollectionCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="场景集合不存在")
        await cls._ensure_project_exists(auth, data.project_id)
        update_data = data.model_copy()
        if not update_data.code:
            update_data.code = exist.code
        other = await ApiAutoCollectionCRUD(auth).get(project_id=data.project_id, code=update_data.code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下集合编码已存在")
        obj = await ApiAutoCollectionCRUD(auth).update_obj_crud(id=id, data=update_data)
        if not obj:
            raise CustomException(msg="更新场景集合失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoCollectionCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def run_service(cls, auth: AuthSchema, id: int, data: ApiAutoCollectionRunSchema) -> dict:
        exist = await ApiAutoCollectionCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="场景集合不存在")
        return await ApiAutoRuntimeService.run_collection(
            auth,
            id,
            environment_id=data.environment_id,
            extra_vars=data.extra_vars,
        )
