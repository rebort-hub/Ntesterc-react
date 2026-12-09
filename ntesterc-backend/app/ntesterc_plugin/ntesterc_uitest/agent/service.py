# -*- coding: utf-8 -*-
# @author: ntesterc

import uuid
from datetime import datetime, timedelta
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import UiAgentCRUD
from .schema import (
    UiAgentCreateSchema,
    UiAgentOutSchema,
    UiAgentQueryParam,
    UiAgentUpdateSchema,
)


class UiAgentService:
    """测试Agent服务层"""

    HEARTBEAT_TTL_SEC = 120

    @staticmethod
    def _out(obj: Any) -> dict:
        return UiAgentOutSchema.model_validate(obj).model_dump()

    @staticmethod
    def _field(row: Any, name: str) -> Any:
        if isinstance(row, dict):
            return row.get(name)
        return getattr(row, name, None)

    @classmethod
    def _is_online(cls, row: Any) -> bool:
        agent_status = cls._field(row, "agent_status")
        updated_time = cls._field(row, "updated_time")
        if agent_status == "offline":
            return False
        if not updated_time:
            return agent_status in {"online", "busy"}
        if isinstance(updated_time, str):
            try:
                updated_time = datetime.fromisoformat(updated_time.replace("Z", "+00:00"))
            except ValueError:
                return agent_status in {"online", "busy"}
        return updated_time >= datetime.now() - timedelta(seconds=cls.HEARTBEAT_TTL_SEC)

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await UiAgentCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="测试Agent不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: UiAgentQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await UiAgentCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=UiAgentOutSchema,
        )
        items = []
        for item in result["items"]:
            row = dict(item)
            row["is_online"] = cls._is_online(row)
            items.append(row)
        result["items"] = items
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: UiAgentCreateSchema) -> dict:
        exist = await UiAgentCRUD(auth).get(agent_key=data.agent_key)
        if exist:
            raise CustomException(msg="Agent 标识已存在")
        payload = data.model_copy()
        if not payload.agent_token:
            payload = payload.model_copy(update={"agent_token": uuid.uuid4().hex})
        obj = await UiAgentCRUD(auth).create_obj_crud(data=payload)
        if not obj:
            raise CustomException(msg="创建测试Agent失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: UiAgentUpdateSchema) -> dict:
        exist = await UiAgentCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="测试Agent不存在")
        other = await UiAgentCRUD(auth).get(agent_key=data.agent_key)
        if other and other.id != id:
            raise CustomException(msg="Agent 标识已存在")
        obj = await UiAgentCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新测试Agent失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await UiAgentCRUD(auth).delete_obj_crud(ids=ids)
