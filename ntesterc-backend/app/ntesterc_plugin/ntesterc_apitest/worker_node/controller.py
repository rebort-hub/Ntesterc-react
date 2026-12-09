# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Header, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoWorkerHeartbeatSchema,
    ApiAutoWorkerNodeCreateSchema,
    ApiAutoWorkerNodeOutSchema,
    ApiAutoWorkerNodeQueryParam,
    ApiAutoWorkerNodeUpdateSchema,
    ApiAutoWorkerRemoteBatchSchema,
    ApiAutoWorkerRemoteStressSchema,
)
from .service import ApiAutoWorkerNodeService

ApiAutoWorkerNodeRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/worker-node",
    tags=["分布式执行节点"],
)


@ApiAutoWorkerNodeRouter.get(
    "/list",
    summary="执行节点列表",
    response_model=ResponseSchema[list[ApiAutoWorkerNodeOutSchema]],
)
async def list_api_auto_worker_node_controller(
    search: Annotated[ApiAutoWorkerNodeQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:worker_node:query"]))],
) -> JSONResponse:
    result = await ApiAutoWorkerNodeService.get_list_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询执行节点列表成功")


@ApiAutoWorkerNodeRouter.post(
    "/create",
    summary="创建执行节点",
    response_model=ResponseSchema[ApiAutoWorkerNodeOutSchema],
)
async def create_api_auto_worker_node_controller(
    data: ApiAutoWorkerNodeCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:worker_node:create"]))],
) -> JSONResponse:
    result = await ApiAutoWorkerNodeService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建执行节点成功")


@ApiAutoWorkerNodeRouter.put(
    "/update/{id}",
    summary="更新执行节点",
    response_model=ResponseSchema[ApiAutoWorkerNodeOutSchema],
)
async def update_api_auto_worker_node_controller(
    id: Annotated[int, Path(description="ID")],
    data: ApiAutoWorkerNodeUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:worker_node:update"]))],
) -> JSONResponse:
    result = await ApiAutoWorkerNodeService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新执行节点成功")


@ApiAutoWorkerNodeRouter.delete(
    "/delete",
    summary="删除执行节点",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_worker_node_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:worker_node:delete"]))],
) -> JSONResponse:
    await ApiAutoWorkerNodeService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除执行节点成功")


@ApiAutoWorkerNodeRouter.post(
    "/heartbeat",
    summary="Slave 节点心跳",
    response_model=ResponseSchema[dict],
)
async def heartbeat_api_auto_worker_node_controller(
    data: ApiAutoWorkerHeartbeatSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:worker_node:update"]))],
) -> JSONResponse:
    result = await ApiAutoWorkerNodeService.heartbeat_service(
        auth=auth, project_id=data.project_id, node_token=data.node_token
    )
    return SuccessResponse(data=result, msg="心跳成功")


@ApiAutoWorkerNodeRouter.post(
    "/remote-stress",
    summary="Slave 远程压测批次",
    response_model=ResponseSchema[dict],
)
async def remote_stress_api_auto_worker_node_controller(
    data: ApiAutoWorkerRemoteStressSchema,
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:worker_node:run"]))],
    x_worker_token: Annotated[str | None, Header(alias="X-Worker-Token")] = None,
) -> JSONResponse:
    token = (x_worker_token or "").strip()
    if not token:
        raise CustomException(msg="缺少 X-Worker-Token")
    result = await ApiAutoWorkerNodeService.remote_stress_service(
        auth=auth, project_id=project_id, node_token=token, data=data
    )
    return SuccessResponse(data=result, msg="远程压测完成")


@ApiAutoWorkerNodeRouter.post(
    "/remote-batch",
    summary="Slave 远程批量回归",
    response_model=ResponseSchema[dict],
)
async def remote_batch_api_auto_worker_node_controller(
    data: ApiAutoWorkerRemoteBatchSchema,
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:worker_node:run"]))],
    x_worker_token: Annotated[str | None, Header(alias="X-Worker-Token")] = None,
) -> JSONResponse:
    token = (x_worker_token or "").strip()
    if not token:
        raise CustomException(msg="缺少 X-Worker-Token")
    result = await ApiAutoWorkerNodeService.remote_batch_service(
        auth=auth, project_id=project_id, node_token=token, data=data
    )
    return SuccessResponse(data=result, msg="远程批量回归完成")


@ApiAutoWorkerNodeRouter.post(
    "/cancel-batch/{execution_id}",
    summary="Slave 接收取消传播",
    response_model=ResponseSchema[dict],
)
async def cancel_batch_api_auto_worker_node_controller(
    execution_id: Annotated[int, Path(description="执行ID")],
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:worker_node:run"]))],
    x_worker_token: Annotated[str | None, Header(alias="X-Worker-Token")] = None,
) -> JSONResponse:
    token = (x_worker_token or "").strip()
    if not token:
        raise CustomException(msg="缺少 X-Worker-Token")
    result = await ApiAutoWorkerNodeService.cancel_local_batch_service(
        auth=auth, project_id=project_id, node_token=token, execution_id=execution_id
    )
    return SuccessResponse(data=result, msg="已请求取消")
