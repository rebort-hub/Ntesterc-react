# -*- coding: utf-8 -*-
# @author: ntesterc

import json
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..engine.flow_normalizer import flow_data_to_steps_json
from .crud import AppCaseCRUD
from .schema import (
    AppCaseCreateSchema,
    AppCaseFlowUpdateSchema,
    AppCaseOutSchema,
    AppCaseQueryParam,
    AppCaseUpdateSchema,
)


class AppCaseService:
    """APP用例服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return AppCaseOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="APP用例不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppCaseQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await AppCaseCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppCaseOutSchema,
        )
        result["items"] = [
            AppCaseOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppCaseCreateSchema) -> dict:

        exist = await AppCaseCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="编码已存在")

        obj = await AppCaseCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建APP用例失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppCaseUpdateSchema) -> dict:
        exist = await AppCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="APP用例不存在")
        other = await AppCaseCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="编码已存在")
        obj = await AppCaseCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新APP用例失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await AppCaseCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def update_flow_service(cls, auth: AuthSchema, id: int, data: AppCaseFlowUpdateSchema) -> dict:
        exist = await AppCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="APP用例不存在")
        try:
            json.loads(data.flow_data)
        except json.JSONDecodeError as exc:
            raise CustomException(msg="编排 JSON 格式不正确") from exc
        payload = AppCaseUpdateSchema.model_validate(exist, from_attributes=True)
        update_data = payload.model_copy(
            update={
                "flow_data": data.flow_data,
                "steps_json": flow_data_to_steps_json(data.flow_data),
                "case_status": data.case_status or payload.case_status,
            }
        )
        obj = await AppCaseCRUD(auth).update_obj_crud(id=id, data=update_data)
        if not obj:
            raise CustomException(msg="更新编排失败")
        return cls._out(obj)
