# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class NotificationRecordOutSchema(BaseSchema, UserBySchema):
    channel_id: int | None = None
    channel_type: str
    channel_name: str | None = None
    title: str
    content: str
    recipients: list | None = None
    msg_type: str
    send_status: str
    error_message: str | None = None
    source_module: str | None = None
    source_ref: str | None = None
    sent_at: DateTimeStr | None = None
    model_config = ConfigDict(from_attributes=True)


class NotificationRecordQueryParam:
    def __init__(
        self,
        channel_id: int | None = Query(None, description="渠道ID"),
        channel_type: str | None = Query(None, description="渠道类型"),
        send_status: str | None = Query(None, description="发送状态"),
        source_module: str | None = Query(None, description="来源模块"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.channel_id = (QueueEnum.eq.value, channel_id)
        self.channel_type = (QueueEnum.eq.value, channel_type)
        self.send_status = (QueueEnum.eq.value, send_status)
        self.source_module = (QueueEnum.eq.value, source_module)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
