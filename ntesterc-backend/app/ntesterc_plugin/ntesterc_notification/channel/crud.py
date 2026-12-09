# @author: ntesterc

import uuid
from collections.abc import Sequence
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from ..common.secret import encrypt_config
from .model import NotificationChannelModel
from .schema import NotificationChannelCreateSchema, NotificationChannelUpdateSchema


class NotificationChannelCRUD(
    CRUDBase[NotificationChannelModel, NotificationChannelCreateSchema, NotificationChannelUpdateSchema]
):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=NotificationChannelModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> NotificationChannelModel | None:
        return await self.get(id=id)

    async def get_by_code(
        self, scope_type: str, project_id: int | None, code: str
    ) -> NotificationChannelModel | None:
        return await self.get(scope_type=scope_type, project_id=project_id, code=code)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[NotificationChannelModel]:
        return await self.list(search=search, order_by=order_by or [{"updated_time": "desc"}])

    async def create_obj_crud(self, data: NotificationChannelCreateSchema) -> NotificationChannelModel | None:
        payload = data.model_copy()
        encrypted = encrypt_config(payload.connection_config or {})
        row = NotificationChannelModel(
            scope_type=payload.scope_type,
            project_id=payload.project_id,
            name=payload.name,
            code=payload.code or f"CH-{uuid.uuid4().hex[:10]}",
            channel_type=payload.channel_type,
            config_encrypted=encrypted,
            channel_status=payload.channel_status,
            is_default=payload.is_default,
            remark=payload.remark,
        )
        self.auth.db.add(row)
        await self.auth.db.flush()
        await self.auth.db.refresh(row)
        return row

    async def update_obj_crud(self, id: int, data: NotificationChannelUpdateSchema) -> NotificationChannelModel | None:
        row = await self.get_obj_by_id_crud(id)
        if not row:
            return None
        payload = data.model_copy()
        row.scope_type = payload.scope_type
        row.project_id = payload.project_id
        row.name = payload.name
        row.channel_type = payload.channel_type
        row.config_encrypted = encrypt_config(payload.connection_config or {})
        row.channel_status = payload.channel_status
        row.is_default = payload.is_default
        row.remark = payload.remark
        if payload.code:
            row.code = payload.code
        await self.auth.db.flush()
        return row

    @staticmethod
    def out(row: NotificationChannelModel) -> dict[str, Any]:
        from .schema import NotificationChannelOutSchema

        return NotificationChannelOutSchema.model_validate(row).model_dump()
