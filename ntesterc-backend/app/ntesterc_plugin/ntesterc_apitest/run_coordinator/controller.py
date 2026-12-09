# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Header, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import ApiAutoCoordinatorRecoverSchema
from .service import ApiAutoRunCoordinatorService

ApiAutoRunCoordinatorRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/run-coordinator",
    tags=["执行协调器"],
)


@ApiAutoRunCoordinatorRouter.get("/status", summary="协调器队列与节点负载", response_model=ResponseSchema[dict])
async def coordinator_status(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_coordinator:query"]))],
) -> JSONResponse:
    data = await ApiAutoRunCoordinatorService.get_status_service(auth, project_id)
    return SuccessResponse(data=data, msg="查询成功")


@ApiAutoRunCoordinatorRouter.post("/pull-job", summary="Slave 拉取待执行作业", response_model=ResponseSchema[dict])
async def coordinator_pull_job(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:worker_node:run"]))],
    x_worker_token: Annotated[str | None, Header(alias="X-Worker-Token")] = None,
) -> JSONResponse:
    token = (x_worker_token or "").strip()
    if not token:
        raise CustomException(msg="缺少 X-Worker-Token")
    data = await ApiAutoRunCoordinatorService.pull_job_service(auth, project_id, token)
    return SuccessResponse(data=data, msg="拉取成功" if data.get("job") else "暂无作业")


@ApiAutoRunCoordinatorRouter.post("/recover-stale", summary="回收离线节点上的作业分配", response_model=ResponseSchema[dict])
async def coordinator_recover_stale(
    data: ApiAutoCoordinatorRecoverSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_coordinator:manage"]))],
) -> JSONResponse:
    result = await ApiAutoRunCoordinatorService.recover_stale_service(
        auth, data.project_id, stale_minutes=data.stale_minutes
    )
    return SuccessResponse(data=result, msg="回收完成")


@ApiAutoRunCoordinatorRouter.post(
    "/dispatch/{execution_id}",
    summary="手动调度执行到 Slave",
    response_model=ResponseSchema[dict],
)
async def coordinator_dispatch(
    execution_id: Annotated[int, Path(description="执行ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_coordinator:manage"]))],
) -> JSONResponse:
    result = await ApiAutoRunCoordinatorService.dispatch_execution_service(auth, execution_id)
    return SuccessResponse(data=result, msg="调度成功")
