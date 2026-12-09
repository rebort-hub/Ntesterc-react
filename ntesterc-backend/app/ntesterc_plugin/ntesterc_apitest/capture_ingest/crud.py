# @author: ntesterc

from collections.abc import Sequence
from typing import Any

from sqlalchemy import select
from sqlalchemy.engine import Result

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from .model import ApiAutoCaptureEntryModel, ApiAutoCaptureSessionModel
from .schema import ApiAutoCaptureSessionCreateSchema


class ApiAutoCaptureSessionCRUD(
    CRUDBase[ApiAutoCaptureSessionModel, ApiAutoCaptureSessionCreateSchema, ApiAutoCaptureSessionCreateSchema]
):
    """录制会话数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoCaptureSessionModel, auth=auth)

    async def get_obj_by_id_crud(
        self, id: int, preload: list[str | Any] | None = None
    ) -> ApiAutoCaptureSessionModel | None:
        return await self.get(id=id, preload=preload)

    async def get_by_session_key_crud(self, session_key: str) -> ApiAutoCaptureSessionModel | None:
        return await self.get(session_key=session_key)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
        preload: list[str | Any] | None = None,
    ) -> Sequence[ApiAutoCaptureSessionModel]:
        return await self.list(search=search, order_by=order_by, preload=preload)


class ApiAutoCaptureEntryCRUD(CRUDBase[ApiAutoCaptureEntryModel, dict, dict]):
    """录制条目数据层"""

    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoCaptureEntryModel, auth=auth)

    async def get_obj_list_by_session_crud(
        self, session_id: int, limit: int = 500
    ) -> Sequence[ApiAutoCaptureEntryModel]:
        sql = (
            select(self.model)
            .where(
                self.model.session_id == session_id,
                self.model.is_deleted == False,  # noqa: E712
            )
            .order_by(self.model.id.desc())
            .limit(limit)
        )
        result: Result = await self.auth.db.execute(sql)
        return result.scalars().all()
