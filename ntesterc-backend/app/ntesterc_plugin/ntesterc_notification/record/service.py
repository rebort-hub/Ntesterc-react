# @author: ntesterc

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from .crud import NotificationRecordCRUD
from .schema import NotificationRecordQueryParam


class NotificationRecordService:
    @classmethod
    async def get_list_service(
        cls, auth: AuthSchema, search: NotificationRecordQueryParam | None = None, limit: int = 100
    ) -> list[dict]:
        rows = await NotificationRecordCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            limit=limit,
        )
        return [NotificationRecordCRUD.out(row) for row in rows]

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        row = await NotificationRecordCRUD(auth).get_obj_by_id_crud(id)
        if not row:
            raise CustomException(msg="发送记录不存在")
        return NotificationRecordCRUD.out(row)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await NotificationRecordCRUD(auth).delete_obj_crud(ids=ids)
