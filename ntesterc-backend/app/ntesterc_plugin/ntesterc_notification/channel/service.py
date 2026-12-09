# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..common.channel_types import is_valid_channel_type, list_channel_types
from ..common.secret import decrypt_config
from .crud import NotificationChannelCRUD
from .schema import (
    NotificationChannelCreateSchema,
    NotificationChannelOutSchema,
    NotificationChannelQueryParam,
    NotificationChannelUpdateSchema,
)


class NotificationChannelService:
    @staticmethod
    def _out(obj: Any, *, include_config: bool = False) -> dict:
        data = NotificationChannelOutSchema.model_validate(obj).model_dump()
        if include_config:
            try:
                data["connection_config"] = decrypt_config(getattr(obj, "config_encrypted", None))
            except Exception as exc:
                raise CustomException(msg=f"渠道配置解密失败: {exc}") from exc
        else:
            data["connection_config"] = None
        return data

    @classmethod
    async def list_channel_types_service(cls) -> list[dict]:
        return list_channel_types()

    @classmethod
    async def get_list_service(
        cls, auth: AuthSchema, search: NotificationChannelQueryParam | None = None
    ) -> list[dict]:
        rows = await NotificationChannelCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
        )
        return [cls._out(row, include_config=False) for row in rows]

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await NotificationChannelCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="通知渠道不存在")
        return cls._out(obj, include_config=True)

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: NotificationChannelCreateSchema) -> dict:
        if not is_valid_channel_type(data.channel_type):
            raise CustomException(msg=f"不支持的渠道类型: {data.channel_type}")
        if data.scope_type == "project" and not data.project_id:
            raise CustomException(msg="项目级渠道必须指定 project_id")
        if data.scope_type == "platform":
            data = data.model_copy(update={"project_id": None})
        exist = await NotificationChannelCRUD(auth).get_by_code(data.scope_type, data.project_id, data.code or "")
        if data.code and exist:
            raise CustomException(msg="同作用域下渠道编码已存在")
        obj = await NotificationChannelCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建通知渠道失败")
        return cls._out(obj, include_config=True)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: NotificationChannelUpdateSchema) -> dict:
        exist = await NotificationChannelCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="通知渠道不存在")
        if not is_valid_channel_type(data.channel_type):
            raise CustomException(msg=f"不支持的渠道类型: {data.channel_type}")
        check_code = (data.code or "").strip() or exist.code
        other = await NotificationChannelCRUD(auth).get_by_code(data.scope_type, data.project_id, check_code)
        if other and other.id != id:
            raise CustomException(msg="同作用域下渠道编码已存在")
        obj = await NotificationChannelCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新通知渠道失败")
        return cls._out(obj, include_config=True)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await NotificationChannelCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def test_channel_service(cls, auth: AuthSchema, id: int) -> dict:
        from ..dispatcher.service import NotificationDispatcherService

        obj = await NotificationChannelCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="通知渠道不存在")
        return await NotificationDispatcherService.test_channel(auth, obj)
