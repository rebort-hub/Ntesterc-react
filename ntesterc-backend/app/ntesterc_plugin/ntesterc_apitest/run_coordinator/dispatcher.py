# @author: ntesterc
"""RunCoordinator 作业分发与节点负载均衡。"""

from __future__ import annotations

from datetime import datetime, timedelta
from typing import Any

import httpx
from sqlalchemy import func, select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log

from ..run_batch.crud import ApiAutoRunBatchCRUD, ApiAutoRunBatchExecutionCRUD
from ..run_batch.model import ApiAutoRunBatchExecutionModel
from ..worker_node.crud import ApiAutoWorkerNodeCRUD
from ..worker_node.model import ApiAutoWorkerNodeModel
from ..worker_node.service import ApiAutoWorkerNodeService


async def count_active_jobs_on_node(auth: AuthSchema, node_id: int) -> int:
    sql = (
        select(func.count())
        .select_from(ApiAutoRunBatchExecutionModel)
        .where(
            ApiAutoRunBatchExecutionModel.worker_node_id == node_id,
            ApiAutoRunBatchExecutionModel.run_status.in_(("pending", "running")),
            ApiAutoRunBatchExecutionModel.is_deleted == False,  # noqa: E712
        )
    )
    result = await auth.db.execute(sql)
    return int(result.scalar_one() or 0)


async def list_slave_loads(auth: AuthSchema, project_id: int) -> list[dict[str, Any]]:
    from ..worker_node.schema import ApiAutoWorkerNodeQueryParam

    search = ApiAutoWorkerNodeQueryParam(project_id=project_id, node_role="slave")
    rows = await ApiAutoWorkerNodeCRUD(auth).get_obj_list_crud(search=search.__dict__)
    out: list[dict[str, Any]] = []
    for row in rows:
        active = await count_active_jobs_on_node(auth, row.id)
        out.append(
            {
                "node_id": row.id,
                "name": row.name,
                "base_url": row.base_url,
                "capacity": row.capacity,
                "active_jobs": active,
                "available_slots": max(0, int(row.capacity) - active),
                "is_online": ApiAutoWorkerNodeService._is_online(row),
                "node_status": row.node_status,
                "last_heartbeat_at": row.last_heartbeat_at,
            }
        )
    return out


async def pick_least_loaded_slave(auth: AuthSchema, project_id: int) -> ApiAutoWorkerNodeModel | None:
    loads = await list_slave_loads(auth, project_id)
    candidates = [x for x in loads if x["is_online"] and x["available_slots"] > 0]
    if not candidates:
        return None
    candidates.sort(key=lambda x: (x["active_jobs"], -x["available_slots"]))
    node_id = candidates[0]["node_id"]
    return await ApiAutoWorkerNodeCRUD(auth).get_obj_by_id_crud(node_id)


async def find_unassigned_pending(auth: AuthSchema, project_id: int) -> ApiAutoRunBatchExecutionModel | None:
    sql = (
        select(ApiAutoRunBatchExecutionModel)
        .where(
            ApiAutoRunBatchExecutionModel.project_id == project_id,
            ApiAutoRunBatchExecutionModel.run_status == "pending",
            ApiAutoRunBatchExecutionModel.worker_node_id.is_(None),
            ApiAutoRunBatchExecutionModel.is_deleted == False,  # noqa: E712
        )
        .order_by(ApiAutoRunBatchExecutionModel.id.asc())
        .limit(1)
    )
    result = await auth.db.execute(sql)
    return result.scalar_one_or_none()


async def assign_execution(auth: AuthSchema, execution: ApiAutoRunBatchExecutionModel, node_id: int) -> None:
    await ApiAutoRunBatchExecutionCRUD(auth).update_row(execution, worker_node_id=node_id)


async def build_job_payload(auth: AuthSchema, execution: ApiAutoRunBatchExecutionModel) -> dict[str, Any]:
    batch = await ApiAutoRunBatchCRUD(auth).get_obj_by_id_crud(execution.batch_id)
    return {
        "execution_id": execution.id,
        "batch_id": execution.batch_id,
        "batch_name": batch.name if batch else None,
        "project_id": execution.project_id,
        "environment_id": execution.environment_id,
        "runtime_overrides": execution.runtime_overrides or {},
        "run_status": execution.run_status,
    }


async def dispatch_push(
    auth: AuthSchema,
    *,
    project_id: int,
    execution_id: int,
    batch_id: int,
    environment_id: int | None,
    runtime_overrides: dict | None,
) -> dict[str, Any]:
    """推送作业到负载最低的在线 Slave。"""
    slave = await pick_least_loaded_slave(auth, project_id)
    if not slave:
        raise CustomException(msg="无可用 Slave 节点（在线且未达并发上限）")

    execution = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_by_id_crud(execution_id)
    if not execution:
        raise CustomException(msg="执行记录不存在")
    await assign_execution(auth, execution, slave.id)
    await auth.db.commit()

    async with httpx.AsyncClient(timeout=3600.0, verify=False) as client:
        url = f"{slave.base_url.rstrip('/')}/apitest/worker-node/remote-batch"
        resp = await client.post(
            url,
            params={"project_id": project_id},
            headers={"X-Worker-Token": slave.node_token},
            json={
                "execution_id": execution_id,
                "batch_id": batch_id,
                "environment_id": environment_id,
                "runtime_overrides": runtime_overrides or {},
            },
        )
        resp.raise_for_status()
        body = resp.json()
    return {
        "distributed": True,
        "mode": "push",
        "node_id": slave.id,
        "node_name": slave.name,
        "result": body.get("data") or body,
    }


async def pull_job_for_worker(
    auth: AuthSchema,
    *,
    project_id: int,
    node_token: str,
) -> dict[str, Any] | None:
    """Slave 拉取待执行作业（Coordinator 分配）。"""
    from sqlalchemy import select as sa_select

    sql = sa_select(ApiAutoWorkerNodeModel).where(
        ApiAutoWorkerNodeModel.project_id == project_id,
        ApiAutoWorkerNodeModel.node_token == node_token,
        ApiAutoWorkerNodeModel.is_deleted == False,  # noqa: E712
    )
    result = await auth.db.execute(sql)
    worker = result.scalar_one_or_none()
    if not worker:
        raise CustomException(msg="节点 Token 无效")
    if worker.node_role != "slave":
        raise CustomException(msg="仅 Slave 节点可拉取作业")

    worker.node_status = "online"
    worker.last_heartbeat_at = datetime.now()
    await auth.db.flush()

    active = await count_active_jobs_on_node(auth, worker.id)
    if active >= worker.capacity:
        return None

    execution = await find_unassigned_pending(auth, project_id)
    if not execution:
        return None

    await assign_execution(auth, execution, worker.id)
    await auth.db.commit()
    payload = await build_job_payload(auth, execution)
    payload["mode"] = "pull"
    payload["node_id"] = worker.id
    return payload


async def recover_stale_assignments(
    auth: AuthSchema,
    *,
    project_id: int,
    stale_minutes: int = 30,
) -> dict[str, Any]:
    """回收离线节点上未完成的作业分配，便于重新调度。"""
    cutoff = datetime.now() - timedelta(minutes=max(5, stale_minutes))
    loads = await list_slave_loads(auth, project_id)
    offline_node_ids = {x["node_id"] for x in loads if not x["is_online"]}

    sql = select(ApiAutoRunBatchExecutionModel).where(
        ApiAutoRunBatchExecutionModel.project_id == project_id,
        ApiAutoRunBatchExecutionModel.run_status.in_(("pending", "running")),
        ApiAutoRunBatchExecutionModel.worker_node_id.isnot(None),
        ApiAutoRunBatchExecutionModel.is_deleted == False,  # noqa: E712
    )
    result = await auth.db.execute(sql)
    recovered: list[int] = []
    for row in result.scalars().all():
        node_id = row.worker_node_id
        stale = node_id in offline_node_ids
        if not stale and row.run_status == "running" and row.started_at and row.started_at < cutoff:
            stale = True
        if stale:
            await ApiAutoRunBatchExecutionCRUD(auth).update_row(
                row,
                worker_node_id=None,
                run_status="pending" if row.run_status == "running" and (row.progress or 0) < 100 else row.run_status,
            )
            recovered.append(row.id)
    if recovered:
        await auth.db.commit()
        log.info("RunCoordinator 回收作业 project_id=%s count=%s", project_id, len(recovered))
    return {"recovered_count": len(recovered), "execution_ids": recovered}


async def propagate_cancel(auth: AuthSchema, execution_id: int) -> dict[str, Any]:
    """向执行节点传播取消（共享 DB 场景下 cancel_requested 已足够，此处做节点通知）。"""
    execution = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_by_id_crud(execution_id)
    if not execution or not execution.worker_node_id:
        return {"notified": False, "reason": "no_worker"}
    node = await ApiAutoWorkerNodeCRUD(auth).get_obj_by_id_crud(execution.worker_node_id)
    if not node or not ApiAutoWorkerNodeService._is_online(node):
        return {"notified": False, "reason": "worker_offline"}
    try:
        async with httpx.AsyncClient(timeout=10.0, verify=False) as client:
            url = f"{node.base_url.rstrip('/')}/apitest/worker-node/cancel-batch/{execution_id}"
            resp = await client.post(
                url,
                params={"project_id": execution.project_id},
                headers={"X-Worker-Token": node.node_token},
            )
            resp.raise_for_status()
        return {"notified": True, "node_id": node.id}
    except Exception as exc:
        log.warning("取消传播失败 execution_id=%s err=%s", execution_id, exc)
        return {"notified": False, "reason": str(exc)[:200]}
