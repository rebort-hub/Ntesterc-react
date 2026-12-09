# @author: ntesterc

from sqlalchemy import func, select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..folder.model import ApiAutoFolderModel
from ..project.crud import ApiAutoProjectCRUD
from ..request.model import ApiAutoRequestModel
from ..run_log.model import ApiAutoRunLogModel


class ApiAutoCenterService:
    """接口中心服务层"""

    @classmethod
    async def get_summary_service(cls, auth: AuthSchema, project_id: int) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

        request_total_sql = (
            select(func.count())
            .select_from(ApiAutoRequestModel)
            .where(ApiAutoRequestModel.project_id == project_id, ApiAutoRequestModel.is_deleted == False)  # noqa: E712
        )
        folder_total_sql = (
            select(func.count())
            .select_from(ApiAutoFolderModel)
            .where(ApiAutoFolderModel.project_id == project_id, ApiAutoFolderModel.is_deleted == False)  # noqa: E712
        )
        request_total = int((await auth.db.execute(request_total_sql)).scalar_one() or 0)
        folder_total = int((await auth.db.execute(folder_total_sql)).scalar_one() or 0)

        method_sql = (
            select(ApiAutoRequestModel.method, func.count())
            .where(ApiAutoRequestModel.project_id == project_id, ApiAutoRequestModel.is_deleted == False)  # noqa: E712
            .group_by(ApiAutoRequestModel.method)
        )
        method_rows = await auth.db.execute(method_sql)
        by_method = {method: count for method, count in method_rows.all()}

        status_sql = (
            select(ApiAutoRequestModel.request_status, func.count())
            .where(ApiAutoRequestModel.project_id == project_id, ApiAutoRequestModel.is_deleted == False)  # noqa: E712
            .group_by(ApiAutoRequestModel.request_status)
        )
        status_rows = await auth.db.execute(status_sql)
        by_status = {status: count for status, count in status_rows.all()}

        recent_sql = (
            select(func.count())
            .select_from(ApiAutoRunLogModel)
            .where(
                ApiAutoRunLogModel.project_id == project_id,
                ApiAutoRunLogModel.is_deleted == False,  # noqa: E712
                ApiAutoRunLogModel.run_type == "request",
            )
        )
        recent_runs = int((await auth.db.execute(recent_sql)).scalar_one() or 0)

        return {
            "project_id": project_id,
            "project_name": project.name,
            "request_total": request_total,
            "folder_total": folder_total,
            "request_by_method": by_method,
            "request_by_status": by_status,
            "request_run_total": recent_runs,
        }
