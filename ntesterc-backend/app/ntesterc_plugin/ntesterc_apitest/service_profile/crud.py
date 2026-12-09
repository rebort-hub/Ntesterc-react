# @author: ntesterc

import json
import uuid
from collections.abc import Sequence

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_base_crud import CRUDBase

from ..engine.secret import decrypt_secret, encrypt_secret
from .model import ApiAutoServiceProfileModel
from .schema import ApiAutoServiceProfileCreateSchema, ApiAutoServiceProfileUpdateSchema


class ApiAutoServiceProfileCRUD(
    CRUDBase[ApiAutoServiceProfileModel, ApiAutoServiceProfileCreateSchema, ApiAutoServiceProfileUpdateSchema]
):
    def __init__(self, auth: AuthSchema) -> None:
        self.auth = auth
        super().__init__(model=ApiAutoServiceProfileModel, auth=auth)

    async def get_obj_by_id_crud(self, id: int) -> ApiAutoServiceProfileModel | None:
        return await self.get(id=id)

    async def get_obj_list_crud(
        self,
        search: dict | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> Sequence[ApiAutoServiceProfileModel]:
        return await self.list(search=search, order_by=order_by or [{"updated_time": "desc"}])

    async def create_obj_crud(self, data: ApiAutoServiceProfileCreateSchema) -> ApiAutoServiceProfileModel | None:
        payload = data.model_copy()
        config = dict(payload.connection_config or {})
        config["profile_type"] = payload.profile_type
        encrypted = encrypt_secret(json.dumps(config, ensure_ascii=False))
        create_data = {
            "project_id": payload.project_id,
            "name": payload.name,
            "code": payload.code or f"SP-{payload.project_id}-{uuid.uuid4().hex[:8]}",
            "profile_type": payload.profile_type,
            "config_encrypted": encrypted,
            "profile_status": payload.profile_status,
            "remark": payload.remark,
        }
        row = ApiAutoServiceProfileModel(**create_data)
        self.auth.db.add(row)
        await self.auth.db.flush()
        await self.auth.db.refresh(row)
        return row

    async def update_obj_crud(self, id: int, data: ApiAutoServiceProfileUpdateSchema) -> ApiAutoServiceProfileModel | None:
        row = await self.get_obj_by_id_crud(id)
        if not row:
            return None
        config = dict(data.connection_config or {})
        config["profile_type"] = data.profile_type
        row.name = data.name
        row.profile_type = data.profile_type
        row.config_encrypted = encrypt_secret(json.dumps(config, ensure_ascii=False))
        row.profile_status = data.profile_status
        row.remark = data.remark
        if data.code:
            row.code = data.code
        await self.auth.db.flush()
        return row
