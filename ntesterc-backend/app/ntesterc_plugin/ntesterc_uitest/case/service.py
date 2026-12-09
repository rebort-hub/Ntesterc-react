# -*- coding: utf-8 -*-
# @author: ntesterc

import json
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..engine.flow_normalizer import default_flow_data, normalize_stored_flow_data
from ..engine.script_builder import extract_script_from_flow, script_to_steps_json
from .crud import UiCaseCRUD
from .schema import (
    UiCaseCreateSchema,
    UiCaseFlowUpdateSchema,
    UiCaseOutSchema,
    UiCaseQueryParam,
    UiCaseUpdateSchema,
)


class UiCaseService:
    """UI用例服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        data = UiCaseOutSchema.model_validate(obj).model_dump()
        base_url = str(data.get("base_url") or "")
        data["flow_data"] = normalize_stored_flow_data(data.get("flow_data"), base_url=base_url)
        return data

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await UiCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="UI用例不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: UiCaseQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await UiCaseCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=UiCaseOutSchema,
        )
        result["items"] = [
            UiCaseOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: UiCaseCreateSchema) -> dict:
        exist = await UiCaseCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="用例编码已存在")
        payload = data.model_copy()
        if not payload.flow_data:
            payload.flow_data = json.dumps(
                default_flow_data(base_url=str(payload.base_url or "")),
                ensure_ascii=False,
            )
        legacy_steps = (payload.steps_json or "").strip()
        if not legacy_steps or legacy_steps == "[]":
            payload.steps_json = "[]"
        obj = await UiCaseCRUD(auth).create_obj_crud(data=payload)
        if not obj:
            raise CustomException(msg="创建UI用例失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: UiCaseUpdateSchema) -> dict:
        exist = await UiCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="UI用例不存在")
        other = await UiCaseCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="用例编码已存在")
        obj = await UiCaseCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新UI用例失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int], *, permanent: bool = False) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        if permanent:
            await UiCaseCRUD(auth).delete_obj_crud(ids=ids)
            return
        await UiCaseCRUD(auth).recycle_obj_crud(ids=ids)

    @classmethod
    async def restore_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await UiCaseCRUD(auth).restore_obj_crud(id=id)
        if not obj:
            raise CustomException(msg="用例不存在或不在回收站")
        return cls._out(obj)

    @classmethod
    async def update_flow_service(cls, auth: AuthSchema, id: int, data: UiCaseFlowUpdateSchema) -> dict:
        exist = await UiCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="UI用例不存在")
        try:
            json.loads(data.flow_data)
        except json.JSONDecodeError as exc:
            raise CustomException(msg="编排 JSON 格式不正确") from exc
        synced_script = extract_script_from_flow(data.flow_data)
        payload = UiCaseUpdateSchema.model_validate(exist, from_attributes=True)
        update_data = payload.model_copy(
            update={
                "flow_data": data.flow_data,
                "steps_json": script_to_steps_json(synced_script) if synced_script else "[]",
                "case_status": data.case_status or payload.case_status,
            }
        )
        obj = await UiCaseCRUD(auth).update_obj_crud(id=id, data=update_data)
        if not obj:
            raise CustomException(msg="更新编排失败")
        return cls._out(obj)
