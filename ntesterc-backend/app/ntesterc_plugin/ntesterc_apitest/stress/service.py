# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..environment.crud import ApiAutoEnvironmentCRUD
from ..project.crud import ApiAutoProjectCRUD
from ..request.crud import ApiAutoRequestCRUD
from .crud import ApiAutoStressJobCRUD
from .schema import (
    ApiAutoStressJobCreateSchema,
    ApiAutoStressJobOutSchema,
    ApiAutoStressJobQueryParam,
    ApiAutoStressJobUpdateSchema,
    ApiAutoStressRunSchema,
)
from .stress_engine import run_stress_job


class ApiAutoStressService:
    """压测服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoStressJobOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project_exists(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def run_service(
        cls, auth: AuthSchema, project_id: int, request_id: int, data: ApiAutoStressRunSchema
    ) -> dict:
        await cls._ensure_project_exists(auth, project_id)
        request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=request_id)
        if not request_obj or request_obj.project_id != project_id:
            raise CustomException(msg="接口不存在")
        if data.environment_id is not None:
            env = await ApiAutoEnvironmentCRUD(auth).get_obj_by_id_crud(id=data.environment_id)
            if not env or env.project_id != project_id:
                raise CustomException(msg="环境不存在")

        if data.distributed:
            from ..worker_node.service import ApiAutoWorkerNodeService

            report = await ApiAutoWorkerNodeService.distributed_stress_service(
                auth,
                project_id,
                request_id,
                concurrency=data.concurrency,
                total_requests=data.total_requests,
                environment_id=data.environment_id,
                extra_vars=data.extra_vars,
            )
            job = await ApiAutoStressJobCRUD(auth).create_obj_crud(
                data=ApiAutoStressJobCreateSchema(
                    project_id=project_id,
                    request_id=request_id,
                    name=f"stress_dist_{request_obj.name}",
                    config={
                        "concurrency": data.concurrency,
                        "total_requests": data.total_requests,
                        "environment_id": data.environment_id,
                        "distributed": True,
                    },
                    report=report,
                    job_status="done",
                )
            )
            return {"job_id": job.id if job else None, "report": report, "job": cls._out(job) if job else None}

        job = await ApiAutoStressJobCRUD(auth).create_obj_crud(
            data=ApiAutoStressJobCreateSchema(
                project_id=project_id,
                request_id=request_id,
                name=f"stress_{request_obj.name}",
                config={
                    "concurrency": data.concurrency,
                    "total_requests": data.total_requests,
                    "environment_id": data.environment_id,
                },
                job_status="running",
            )
        )
        if not job:
            raise CustomException(msg="创建压测任务失败")

        try:
            report = await run_stress_job(
                auth,
                request_obj,
                environment_id=data.environment_id,
                extra_vars=data.extra_vars,
                auth_profile_id=data.auth_profile_id,
                concurrency=data.concurrency,
                total_requests=data.total_requests,
            )
            updated = await ApiAutoStressJobCRUD(auth).update_obj_crud(
                id=job.id,
                data=ApiAutoStressJobUpdateSchema(
                    project_id=project_id,
                    request_id=request_id,
                    name=job.name,
                    config=job.config,
                    report=report,
                    job_status="done",
                ),
            )
            return {"job_id": job.id, "report": report, "job": cls._out(updated) if updated else None}
        except Exception as exc:
            await ApiAutoStressJobCRUD(auth).update_obj_crud(
                id=job.id,
                data=ApiAutoStressJobUpdateSchema(
                    project_id=project_id,
                    request_id=request_id,
                    name=job.name,
                    config=job.config,
                    report={"error": str(exc)},
                    job_status="failed",
                    error_message=str(exc),
                ),
            )
            raise CustomException(msg=str(exc)) from exc

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoStressJobQueryParam | None = None,
        limit: int = 50,
    ) -> list[dict]:
        order = [{"id": "desc"}]
        rows = await ApiAutoStressJobCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=order,
        )
        sliced = list(rows)[: max(1, min(limit, 200))]
        return [
            {
                "id": row.id,
                "name": row.name,
                "job_status": row.job_status,
                "request_id": row.request_id,
                "created_time": row.created_time,
            }
            for row in sliced
        ]

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, job_id: int) -> dict:
        obj = await ApiAutoStressJobCRUD(auth).get_obj_by_id_crud(id=job_id)
        if not obj:
            raise CustomException(msg="压测任务不存在")
        await cls._ensure_project_exists(auth, obj.project_id)
        return {
            "id": obj.id,
            "name": obj.name,
            "job_status": obj.job_status,
            "config": obj.config,
            "report": obj.report,
            "request_id": obj.request_id,
            "project_id": obj.project_id,
            "created_time": obj.created_time,
        }
