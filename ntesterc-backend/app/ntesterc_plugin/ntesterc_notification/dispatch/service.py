# @author: ntesterc

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..dispatcher.service import NotificationDispatcherService
from .schema import NotificationSendSchema


class NotificationDispatchService:
    @classmethod
    async def send_service(cls, auth: AuthSchema, data: NotificationSendSchema) -> dict:
        if not data.channel_id and not data.channel_code:
            raise CustomException(msg="必须指定 channel_id 或 channel_code")
        if not (data.content or "").strip():
            raise CustomException(msg="通知内容不能为空")
        return await NotificationDispatcherService.send(
            auth,
            channel_id=data.channel_id,
            channel_code=data.channel_code,
            scope_type=data.scope_type,
            project_id=data.project_id,
            title=data.title,
            content=data.content,
            recipients=data.recipients,
            msg_type=data.msg_type,
            source_module=data.source_module,
            source_ref=data.source_ref,
        )
