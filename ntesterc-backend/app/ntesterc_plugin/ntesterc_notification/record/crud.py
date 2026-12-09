# @author: ntesterc

from collections.abc import Sequence
from datetime import datetime
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import NotificationRecordModel


class NotificationRecordCRUD(CRUDBase[NotificationRecordModel, dict, dict]):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=NotificationRecordModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> NotificationRecordModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        limit: int = 200,
    ) -> Sequence[NotificationRecordModel]:
        rows = await self.list(search=search, order_by=order_by or [{"id": "desc"}])
        return list(rows)[:limit]

    async def create_row(self, **kwargs: Any) -> NotificationRecordModel:
        row = NotificationRecordModel(**kwargs)
        self.auth.db.add(row)
        await self.auth.db.flush()
        await self.auth.db.refresh(row)
        return row

    async def mark_result(
        self,
        row: NotificationRecordModel,
        *,
        send_status: str,
        error_message: str | None = None,
        response_snapshot: dict | None = None,
    ) -> NotificationRecordModel:
        row.send_status = send_status
        row.error_message = error_message
        row.response_snapshot = response_snapshot
        if send_status == "sent":
            row.sent_at = datetime.now()
        await self.auth.db.flush()
        return row

    @staticmethod
    def out(row: NotificationRecordModel) -> dict:
        from .schema import NotificationRecordOutSchema

        return NotificationRecordOutSchema.model_validate(row).model_dump()
