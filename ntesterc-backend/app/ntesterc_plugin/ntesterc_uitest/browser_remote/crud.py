# -*- coding: utf-8 -*-
# @author: ntesterc

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase
from app.ntesterc_core.ntesterc_base_schema import BaseSchema

from .model import UiBrowserRemoteModel


class UiBrowserRemoteCRUD(CRUDBase[UiBrowserRemoteModel, BaseSchema, BaseSchema]):
    def __init__(self, auth: AuthSchema) -> None:
        super().__init__(model=UiBrowserRemoteModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> UiBrowserRemoteModel | None:
        return await self.get(id=id)
