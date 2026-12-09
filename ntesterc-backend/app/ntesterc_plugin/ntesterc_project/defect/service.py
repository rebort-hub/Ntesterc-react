# @author: ntesterc

from datetime import datetime
from typing import Any
from sqlalchemy import func, select
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_permission import Permission
from .crud import DefectCRUD
from .model import DefectModel
from .schema import (
    DefectCreateSchema,
    DefectOutSchema,
    DefectQueryParam,
    DefectStatMetricSchema,
    DefectStatsOutSchema,
    DefectUpdateSchema,
)


STAT_GROUPS: dict[str, tuple[str, list[str]]] = {
    "total": ("缺陷总数", []),
    "pending": ("待处理", ["open", "confirmed"]),
    "in_progress": ("处理中", ["in_progress"]),
    "pending_verify": ("待验证", ["fixed"]),
    "closed": ("已关闭", ["closed", "verified"]),
    "reopened": ("重开缺陷", ["reopened"]),
}


class DefectService:
    """缺陷服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return DefectOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await DefectCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="缺陷不存在")
        return cls._out(obj)

    @classmethod
    async def get_stats_service(
        cls, auth: AuthSchema, project_id: int | None = None
    ) -> dict:
        """缺陷列表页顶部统计（含较昨日变化）"""
        today_start = datetime.now().replace(hour=0, minute=0, second=0, microsecond=0)

        async def _count(statuses: list[str], *, before: datetime | None = None) -> int:
            stmt = select(func.count(DefectModel.id)).where(
                DefectModel.is_deleted == False  # noqa: E712
            )
            if project_id is not None:
                stmt = stmt.where(DefectModel.project_id == project_id)
            if statuses:
                stmt = stmt.where(DefectModel.defect_status.in_(statuses))
            if before is not None:
                stmt = stmt.where(DefectModel.created_time < before)
            stmt = await Permission(DefectModel, auth).filter_query(stmt)
            return int((await auth.db.execute(stmt)).scalar_one() or 0)

        metrics: dict[str, DefectStatMetricSchema] = {}
        for key, (label, statuses) in STAT_GROUPS.items():
            current = await _count(statuses)
            yesterday = await _count(statuses, before=today_start)
            metrics[key] = DefectStatMetricSchema(
                key=key,
                label=label,
                count=current,
                delta=current - yesterday,
                statuses=list(statuses),
            )

        return DefectStatsOutSchema(
            total=metrics["total"],
            pending=metrics["pending"],
            in_progress=metrics["in_progress"],
            pending_verify=metrics["pending_verify"],
            closed=metrics["closed"],
            reopened=metrics["reopened"],
        ).model_dump()

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: DefectQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await DefectCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=DefectOutSchema,
        )
        result["items"] = [
            DefectOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: DefectCreateSchema) -> dict:
        exist = await DefectCRUD(auth).get(project_id=data.project_id, code=data.code)
        if exist:
            raise CustomException(msg="同一项目下缺陷编码已存在")
        obj = await DefectCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建缺陷失败")
        try:
            from .notify import dispatch_defect_notifications

            await dispatch_defect_notifications(auth, defect=obj, event="created")
        except Exception:
            # 通知失败不影响缺陷创建
            from app.ntesterc_core.ntesterc_logging import log

            log.exception("缺陷创建通知派发异常 defect_id=%s", getattr(obj, "id", None))
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: DefectUpdateSchema) -> dict:
        exist = await DefectCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="缺陷不存在")
        other = await DefectCRUD(auth).get(project_id=data.project_id, code=data.code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下缺陷编码已存在")
        old_status = str(getattr(exist, "defect_status", "") or "")
        obj = await DefectCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新缺陷失败")
        new_status = str(getattr(obj, "defect_status", "") or "")
        if old_status != new_status:
            try:
                from .notify import dispatch_defect_notifications

                await dispatch_defect_notifications(
                    auth,
                    defect=obj,
                    event="status_changed",
                    old_status=old_status,
                )
            except Exception:
                from app.ntesterc_core.ntesterc_logging import log

                log.exception("缺陷状态变更通知派发异常 defect_id=%s", getattr(obj, "id", None))
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await DefectCRUD(auth).delete_obj_crud(ids=ids)
