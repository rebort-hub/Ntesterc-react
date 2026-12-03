# @author: ntesterc

from app.api.v1.ntesterc_system.auth.schema import AuthSchema

from ..channel.crud import NotificationChannelCRUD
from ..common.channel_types import list_channel_types
from ..record.crud import NotificationRecordCRUD


class NotificationCenterService:
    @classmethod
    async def overview_service(cls, auth: AuthSchema) -> dict:
        channels = await NotificationChannelCRUD(auth).get_obj_list_crud()
        records = await NotificationRecordCRUD(auth).get_obj_list_crud(limit=500)
        active = sum(1 for c in channels if c.channel_status == "active")
        sent = sum(1 for r in records if r.send_status == "sent")
        failed = sum(1 for r in records if r.send_status == "failed")
        by_type: dict[str, int] = {}
        for c in channels:
            by_type[c.channel_type] = by_type.get(c.channel_type, 0) + 1
        return {
            "channel_total": len(channels),
            "channel_active": active,
            "record_total": len(records),
            "record_sent": sent,
            "record_failed": failed,
            "channels_by_type": by_type,
            "channel_types": list_channel_types(),
        }
