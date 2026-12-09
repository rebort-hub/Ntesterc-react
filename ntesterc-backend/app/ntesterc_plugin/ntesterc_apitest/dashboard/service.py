# @author: ntesterc

from sqlalchemy import func, select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..auth_profile.model import ApiAutoAuthProfileModel
from ..collection.model import ApiAutoCollectionModel
from ..environment.model import ApiAutoEnvironmentModel
from ..project.crud import ApiAutoProjectCRUD
from ..request.model import ApiAutoRequestModel
from ..run_log.model import ApiAutoRunLogModel
from ..run_batch.model import ApiAutoRunBatchExecutionModel
from ..test_case.model import ApiAutoTestCaseModel


class ApiAutoDashboardService:
    """接口看板服务层"""

    @classmethod
    async def _count(cls, auth: AuthSchema, model: type, project_id: int) -> int:
        sql = (
            select(func.count())
            .select_from(model)
            .where(model.project_id == project_id, model.is_deleted == False)  # noqa: E712
        )
        result = await auth.db.execute(sql)
        return int(result.scalar_one() or 0)

    @classmethod
    async def _run_log_stats(cls, auth: AuthSchema, project_id: int) -> dict:
        sql = (
            select(ApiAutoRunLogModel.run_status, func.count())
            .where(
                ApiAutoRunLogModel.project_id == project_id,
                ApiAutoRunLogModel.is_deleted == False,  # noqa: E712
            )
            .group_by(ApiAutoRunLogModel.run_status)
        )
        result = await auth.db.execute(sql)
        stats = {status: count for status, count in result.all()}
        total_runs = sum(stats.values())
        passed = int(stats.get("passed", 0))
        failed = int(stats.get("failed", 0))
        error = int(stats.get("error", 0))
        running = int(stats.get("running", 0))
        success_rate = round((passed / total_runs) * 100, 2) if total_runs else 0.0
        return {
            "total_runs": total_runs,
            "passed": passed,
            "failed": failed,
            "error": error,
            "running": running,
            "success_rate": success_rate,
            "by_status": stats,
        }

    @classmethod
    async def get_overview_service(cls, auth: AuthSchema, project_id: int) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        counts = {
            "requests": await cls._count(auth, ApiAutoRequestModel, project_id),
            "test_cases": await cls._count(auth, ApiAutoTestCaseModel, project_id),
            "collections": await cls._count(auth, ApiAutoCollectionModel, project_id),
            "environments": await cls._count(auth, ApiAutoEnvironmentModel, project_id),
            "auth_profiles": await cls._count(auth, ApiAutoAuthProfileModel, project_id),
        }
        run_stats = await cls._run_log_stats(auth, project_id)
        batch_stats = await cls._batch_execution_stats(auth, project_id)
        trend = await cls._run_trend_7d(auth, project_id)
        return {
            "project_id": project_id,
            "project_name": project.name,
            "counts": counts,
            "run_stats": run_stats,
            "batch_stats": batch_stats,
            "trend_7d": trend,
        }

    @classmethod
    async def _batch_execution_stats(cls, auth: AuthSchema, project_id: int) -> dict:
        sql = (
            select(ApiAutoRunBatchExecutionModel.run_status, func.count())
            .where(
                ApiAutoRunBatchExecutionModel.project_id == project_id,
                ApiAutoRunBatchExecutionModel.is_deleted == False,  # noqa: E712
            )
            .group_by(ApiAutoRunBatchExecutionModel.run_status)
        )
        result = await auth.db.execute(sql)
        stats = {status: count for status, count in result.all()}
        total = sum(stats.values())
        passed = int(stats.get("passed", 0))
        return {
            "total_executions": total,
            "passed": passed,
            "failed": int(stats.get("failed", 0)),
            "running": int(stats.get("running", 0)),
            "pending": int(stats.get("pending", 0)),
            "pass_rate": round((passed / total) * 100, 2) if total else 0.0,
            "by_status": stats,
        }

    @classmethod
    async def _run_trend_7d(cls, auth: AuthSchema, project_id: int) -> list[dict]:
        from datetime import datetime, timedelta

        since = datetime.now() - timedelta(days=7)
        day_expr = func.date(ApiAutoRunLogModel.created_time)
        sql = (
            select(day_expr, ApiAutoRunLogModel.run_status, func.count())
            .where(
                ApiAutoRunLogModel.project_id == project_id,
                ApiAutoRunLogModel.is_deleted == False,  # noqa: E712
                ApiAutoRunLogModel.created_time >= since,
            )
            .group_by(day_expr, ApiAutoRunLogModel.run_status)
            .order_by(day_expr)
        )
        result = await auth.db.execute(sql)
        buckets: dict[str, dict[str, int]] = {}
        for day, status, count in result.all():
            key = str(day)
            if key not in buckets:
                buckets[key] = {"date": key, "passed": 0, "failed": 0, "total": 0}
            buckets[key]["total"] += int(count)
            if status == "passed":
                buckets[key]["passed"] += int(count)
            elif status in {"failed", "error"}:
                buckets[key]["failed"] += int(count)
        return list(buckets.values())
