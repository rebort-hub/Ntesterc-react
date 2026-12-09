# @author: ntesterc

from __future__ import annotations

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..channel.crud import NotificationChannelCRUD
from ..channel.model import NotificationChannelModel
from ..common.secret import decrypt_config
from ..record.crud import NotificationRecordCRUD
from .base import SendPayload
from .registry import get_adapter


class NotificationDispatcherService:
    @classmethod
    async def _resolve_channel(
        cls,
        auth: AuthSchema,
        *,
        channel_id: int | None = None,
        channel_code: str | None = None,
        scope_type: str = "platform",
        project_id: int | None = None,
    ) -> NotificationChannelModel:
        crud = NotificationChannelCRUD(auth)
        if channel_id:
            row = await crud.get_obj_by_id_crud(channel_id)
        elif channel_code:
            row = await crud.get_by_code(scope_type, project_id, channel_code)
        else:
            raise CustomException(msg="必须指定 channel_id 或 channel_code")
        if not row:
            raise CustomException(msg="通知渠道不存在")
        if row.channel_status != "active":
            raise CustomException(msg="通知渠道已禁用")
        return row

    @classmethod
    async def send(
        cls,
        auth: AuthSchema,
        *,
        channel_id: int | None = None,
        channel_code: str | None = None,
        scope_type: str = "platform",
        project_id: int | None = None,
        title: str = "",
        content: str = "",
        recipients: list[str] | None = None,
        msg_type: str = "text",
        source_module: str | None = None,
        source_ref: str | None = None,
        write_record: bool = True,
    ) -> dict[str, Any]:
        channel = await cls._resolve_channel(
            auth,
            channel_id=channel_id,
            channel_code=channel_code,
            scope_type=scope_type,
            project_id=project_id,
        )
        adapter = get_adapter(channel.channel_type)
        if not adapter:
            raise CustomException(msg=f"未注册渠道适配器: {channel.channel_type}")

        config = decrypt_config(channel.config_encrypted)
        payload = SendPayload(title=title, content=content, recipients=recipients, msg_type=msg_type)

        record_crud = NotificationRecordCRUD(auth)
        record = None
        if write_record:
            record = await record_crud.create_row(
                channel_id=channel.id,
                channel_type=channel.channel_type,
                channel_name=channel.name,
                title=title,
                content=content,
                recipients=recipients,
                msg_type=msg_type,
                send_status="pending",
                source_module=source_module,
                source_ref=source_ref,
            )

        result = await adapter.send(config, payload)
        if record:
            await record_crud.mark_result(
                record,
                send_status="sent" if result.ok else "failed",
                error_message=result.error,
                response_snapshot=result.detail,
            )

        return {
            "ok": result.ok,
            "channel_id": channel.id,
            "channel_type": channel.channel_type,
            "record_id": record.id if record else None,
            "error": result.error,
            "detail": result.detail,
        }

    @classmethod
    async def test_channel(cls, auth: AuthSchema, channel: NotificationChannelModel) -> dict[str, Any]:
        adapter = get_adapter(channel.channel_type)
        if not adapter:
            raise CustomException(msg=f"未注册渠道适配器: {channel.channel_type}")
        config = decrypt_config(channel.config_encrypted)
        result = await adapter.test(config)
        return {
            "ok": result.ok,
            "channel_id": channel.id,
            "channel_type": channel.channel_type,
            "error": result.error,
            "detail": result.detail,
        }
