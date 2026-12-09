# @author: ntesterc

from sqlalchemy import func, select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from ..run_batch.model import ApiAutoRunBatchExecutionModel
from . import dispatcher


class ApiAutoRunCoordinatorService:
    @classmethod
    async def get_status_service(cls, auth: AuthSchema, project_id: int) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

        pending_sql = (
            select(func.count())
            .select_from(ApiAutoRunBatchExecutionModel)
            .where(
                ApiAutoRunBatchExecutionModel.project_id == project_id,
                ApiAutoRunBatchExecutionModel.run_status == "pending",
                ApiAutoRunBatchExecutionModel.worker_node_id.is_(None),
                ApiAutoRunBatchExecutionModel.is_deleted == False,  # noqa: E712
            )
        )
        running_sql = (
            select(func.count())
            .select_from(ApiAutoRunBatchExecutionModel)
            .where(
                ApiAutoRunBatchExecutionModel.project_id == project_id,
                ApiAutoRunBatchExecutionModel.run_status == "running",
                ApiAutoRunBatchExecutionModel.is_deleted == False,  # noqa: E712
            )
        )
        pending = int((await auth.db.execute(pending_sql)).scalar_one() or 0)
        running = int((await auth.db.execute(running_sql)).scalar_one() or 0)
        nodes = await dispatcher.list_slave_loads(auth, project_id)
        online = sum(1 for n in nodes if n["is_online"])
        total_slots = sum(n["available_slots"] for n in nodes if n["is_online"])

        return {
            "project_id": project_id,
            "queue": {"pending_unassigned": pending, "running": running},
            "nodes": nodes,
            "online_slaves": online,
            "available_slots": total_slots,
        }

    @classmethod
    async def pull_job_service(cls, auth: AuthSchema, project_id: int, node_token: str) -> dict:
        job = await dispatcher.pull_job_for_worker(auth, project_id=project_id, node_token=node_token)
        if not job:
            return {"job": None}
        return {"job": job}

    @classmethod
    async def recover_stale_service(
        cls, auth: AuthSchema, project_id: int, stale_minutes: int = 30
    ) -> dict:
        return await dispatcher.recover_stale_assignments(
            auth, project_id=project_id, stale_minutes=stale_minutes
        )

    @classmethod
    async def dispatch_execution_service(cls, auth: AuthSchema, execution_id: int) -> dict:
        from ..run_batch.crud import ApiAutoRunBatchExecutionCRUD

        execution = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_by_id_crud(execution_id)
        if not execution:
            raise CustomException(msg="执行记录不存在")
        if execution.run_status not in {"pending", "running"}:
            raise CustomException(msg="仅 pending/running 状态可调度")
        return await dispatcher.dispatch_push(
            auth,
            project_id=execution.project_id,
            execution_id=execution.id,
            batch_id=execution.batch_id,
            environment_id=execution.environment_id,
            runtime_overrides=execution.runtime_overrides,
        )
