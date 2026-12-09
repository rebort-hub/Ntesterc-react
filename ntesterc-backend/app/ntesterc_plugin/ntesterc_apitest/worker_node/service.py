# @author: ntesterc

from datetime import datetime, timedelta
from typing import Any

import httpx
import secrets

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from ..run_batch.crud import ApiAutoRunBatchExecutionCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..stress.stress_engine import run_stress_job
from .crud import ApiAutoWorkerNodeCRUD
from .schema import (
    ApiAutoWorkerNodeCreateSchema,
    ApiAutoWorkerNodeOutSchema,
    ApiAutoWorkerNodeQueryParam,
    ApiAutoWorkerNodeUpdateSchema,
    ApiAutoWorkerRemoteStressSchema,
)


class ApiAutoWorkerNodeService:
    HEARTBEAT_TTL_SEC = 120

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoWorkerNodeOutSchema.model_validate(obj).model_dump()

    @classmethod
    def _is_online(cls, row: Any) -> bool:
        if row.node_status == "offline":
            return False
        if not row.last_heartbeat_at:
            return row.node_status == "online"
        return row.last_heartbeat_at >= datetime.now() - timedelta(seconds=cls.HEARTBEAT_TTL_SEC)

    @classmethod
    async def get_list_service(
        cls, auth: AuthSchema, search: ApiAutoWorkerNodeQueryParam | None = None
    ) -> list[dict]:
        rows = await ApiAutoWorkerNodeCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"updated_time": "desc"}],
        )
        out = []
        for row in rows:
            item = cls._out(row)
            item["is_online"] = cls._is_online(row)
            out.append(item)
        return out

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoWorkerNodeCreateSchema) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=data.project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        payload = data.model_copy()
        if not payload.node_token:
            payload.node_token = secrets.token_urlsafe(24)
        obj = await ApiAutoWorkerNodeCRUD(auth).create_obj_crud(data=payload)
        if not obj:
            raise CustomException(msg="创建节点失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoWorkerNodeUpdateSchema) -> dict:
        exist = await ApiAutoWorkerNodeCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="节点不存在")
        obj = await ApiAutoWorkerNodeCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新节点失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoWorkerNodeCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def heartbeat_service(cls, auth: AuthSchema, project_id: int, node_token: str) -> dict:
        from sqlalchemy import select

        from .model import ApiAutoWorkerNodeModel

        sql = select(ApiAutoWorkerNodeModel).where(
            ApiAutoWorkerNodeModel.project_id == project_id,
            ApiAutoWorkerNodeModel.node_token == node_token,
            ApiAutoWorkerNodeModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        row = result.scalar_one_or_none()
        if not row:
            raise CustomException(msg="节点 Token 无效")
        row.node_status = "online"
        row.last_heartbeat_at = datetime.now()
        await auth.db.flush()
        return {"ok": True, "node_id": row.id, "name": row.name}

    @classmethod
    async def remote_stress_service(
        cls, auth: AuthSchema, project_id: int, node_token: str, data: ApiAutoWorkerRemoteStressSchema
    ) -> dict:
        from sqlalchemy import select

        from .model import ApiAutoWorkerNodeModel

        sql = select(ApiAutoWorkerNodeModel).where(
            ApiAutoWorkerNodeModel.project_id == project_id,
            ApiAutoWorkerNodeModel.node_token == node_token,
            ApiAutoWorkerNodeModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        row = result.scalar_one_or_none()
        if not row:
            raise CustomException(msg="节点 Token 无效")
        snap = data.request_snapshot
        request_id = snap.get("request_id") or snap.get("id")
        if not request_id:
            raise CustomException(msg="request_snapshot 缺少 request_id")
        request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=int(request_id))
        if not request_obj or request_obj.project_id != project_id:
            raise CustomException(msg="接口不存在")
        row.node_status = "busy"
        await auth.db.flush()
        try:
            report = await run_stress_job(
                auth,
                request_obj,
                environment_id=data.environment_id,
                extra_vars=data.extra_vars,
                auth_profile_id=None,
                concurrency=min(data.concurrency, row.capacity),
                total_requests=data.total_requests,
            )
            return {"node_id": row.id, "node_name": row.name, "report": report}
        finally:
            row.node_status = "online"
            row.last_heartbeat_at = datetime.now()
            await auth.db.flush()

    @classmethod
    async def remote_batch_service(
        cls, auth: AuthSchema, project_id: int, node_token: str, data: Any
    ) -> dict:
        from sqlalchemy import select

        from .model import ApiAutoWorkerNodeModel

        sql = select(ApiAutoWorkerNodeModel).where(
            ApiAutoWorkerNodeModel.project_id == project_id,
            ApiAutoWorkerNodeModel.node_token == node_token,
            ApiAutoWorkerNodeModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        row = result.scalar_one_or_none()
        if not row:
            raise CustomException(msg="节点 Token 无效")
        row.node_status = "busy"
        await auth.db.flush()
        try:
            from ..run_batch.executor import execute_batch_execution

            await execute_batch_execution(int(data.execution_id))
            return {"node_id": row.id, "node_name": row.name, "execution_id": data.execution_id}
        finally:
            row.node_status = "online"
            row.last_heartbeat_at = datetime.now()
            await auth.db.flush()

    @classmethod
    async def cancel_local_batch_service(
        cls, auth: AuthSchema, project_id: int, node_token: str, execution_id: int
    ) -> dict:
        from sqlalchemy import select

        from ..run_batch.crud import ApiAutoRunBatchExecutionCRUD
        from .model import ApiAutoWorkerNodeModel

        sql = select(ApiAutoWorkerNodeModel).where(
            ApiAutoWorkerNodeModel.project_id == project_id,
            ApiAutoWorkerNodeModel.node_token == node_token,
            ApiAutoWorkerNodeModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        row = result.scalar_one_or_none()
        if not row:
            raise CustomException(msg="节点 Token 无效")

        execution = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_by_id_crud(execution_id)
        if not execution or execution.project_id != project_id:
            raise CustomException(msg="执行记录不存在")
        updated = await ApiAutoRunBatchExecutionCRUD(auth).update_row(execution, cancel_requested=True)
        await auth.db.commit()
        return {"execution_id": execution_id, "cancel_requested": True, "run_status": updated.run_status}

    @classmethod
    async def distributed_batch_service(
        cls,
        auth: AuthSchema,
        project_id: int,
        *,
        execution_id: int,
        batch_id: int,
        environment_id: int | None,
        runtime_overrides: dict | None,
    ) -> dict:
        from ..run_coordinator.dispatcher import dispatch_push

        return await dispatch_push(
            auth,
            project_id=project_id,
            execution_id=execution_id,
            batch_id=batch_id,
            environment_id=environment_id,
            runtime_overrides=runtime_overrides,
        )

    @classmethod
    async def distributed_stress_service(
        cls,
        auth: AuthSchema,
        project_id: int,
        request_id: int,
        *,
        concurrency: int,
        total_requests: int,
        environment_id: int | None,
        extra_vars: dict | None,
    ) -> dict:
        search = ApiAutoWorkerNodeQueryParam(project_id=project_id, node_role="slave")
        rows = await ApiAutoWorkerNodeCRUD(auth).get_obj_list_crud(search=search.__dict__)
        slaves = [r for r in rows if r.node_role == "slave" and cls._is_online(r)]
        if not slaves:
            raise CustomException(msg="无在线 Slave 节点，请先在分布式节点页注册并心跳")

        request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=request_id)
        if not request_obj or request_obj.project_id != project_id:
            raise CustomException(msg="接口不存在")

        per_node = max(1, total_requests // len(slaves))
        remainder = total_requests - per_node * len(slaves)
        per_conc = max(1, concurrency // len(slaves))
        snapshot = {
            "request_id": request_obj.id,
            "method": request_obj.method,
            "path": request_obj.path,
            "protocol": getattr(request_obj, "protocol", "http"),
        }
        node_reports: list[dict] = []
        async with httpx.AsyncClient(timeout=600.0, verify=False) as client:
            for idx, slave in enumerate(slaves):
                batch_total = per_node + (1 if idx < remainder else 0)
                if batch_total <= 0:
                    continue
                url = f"{slave.base_url.rstrip('/')}/apitest/worker-node/remote-stress"
                try:
                    resp = await client.post(
                        url,
                        params={"project_id": project_id},
                        headers={"X-Worker-Token": slave.node_token},
                        json={
                            "request_snapshot": snapshot,
                            "concurrency": min(per_conc, slave.capacity),
                            "total_requests": batch_total,
                            "environment_id": environment_id,
                            "extra_vars": extra_vars or {},
                        },
                    )
                    resp.raise_for_status()
                    body = resp.json()
                    node_reports.append(
                        {
                            "node_id": slave.id,
                            "node_name": slave.name,
                            "report": body.get("data") or body,
                        }
                    )
                except Exception as exc:
                    node_reports.append(
                        {"node_id": slave.id, "node_name": slave.name, "error": str(exc)[:300]}
                    )

        success = sum(
            int(((r.get("report") or {}).get("summary") or {}).get("success") or 0)
            for r in node_reports
            if "report" in r
        )
        failed = sum(
            int(((r.get("report") or {}).get("summary") or {}).get("failed") or 0)
            for r in node_reports
            if "report" in r
        )
        return {
            "distributed": True,
            "slave_count": len(slaves),
            "summary": {
                "total_requests": total_requests,
                "concurrency": concurrency,
                "success": success,
                "failed": failed,
            },
            "node_reports": node_reports,
        }
