# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoSyncOpenApiImportSchema,
    ApiAutoSyncPushSchema,
    ApiAutoSyncTargetCreateSchema,
    ApiAutoSyncTargetQueryParam,
    ApiAutoSyncTargetUpdateSchema,
)
from .service import ApiAutoSyncService

ApiAutoSyncRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/sync",
    tags=["数据同步"],
)


@ApiAutoSyncRouter.get(
    "/target/list",
    summary="同步目标列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_api_auto_sync_target_controller(
    search: Annotated[ApiAutoSyncTargetQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:sync:query"]))],
) -> JSONResponse:
    result = await ApiAutoSyncService.get_target_list_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询同步目标列表成功")


@ApiAutoSyncRouter.post(
    "/target/create",
    summary="创建同步目标",
    response_model=ResponseSchema[dict],
)
async def create_api_auto_sync_target_controller(
    data: ApiAutoSyncTargetCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:sync:create"]))],
) -> JSONResponse:
    result = await ApiAutoSyncService.create_target_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建同步目标成功")


@ApiAutoSyncRouter.put(
    "/target/update/{id}",
    summary="更新同步目标",
    response_model=ResponseSchema[dict],
)
async def update_api_auto_sync_target_controller(
    id: Annotated[int, Path(description="同步目标ID")],
    data: ApiAutoSyncTargetUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:sync:update"]))],
) -> JSONResponse:
    result = await ApiAutoSyncService.update_target_service(auth=auth, target_id=id, data=data)
    return SuccessResponse(data=result, msg="更新同步目标成功")


@ApiAutoSyncRouter.delete(
    "/target/delete",
    summary="删除同步目标",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_sync_target_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:sync:delete"]))],
) -> JSONResponse:
    for target_id in ids:
        await ApiAutoSyncService.delete_target_service(auth=auth, target_id=target_id)
    return SuccessResponse(msg="删除同步目标成功")


@ApiAutoSyncRouter.post(
    "/push",
    summary="推送项目数据到外部目标",
    response_model=ResponseSchema[dict],
)
async def push_api_auto_sync_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:sync:push"]))],
    project_id: Annotated[int, Query(description="项目ID")],
    data: ApiAutoSyncPushSchema,
) -> JSONResponse:
    result = await ApiAutoSyncService.push_service(auth=auth, project_id=project_id, data=data)
    return SuccessResponse(data=result, msg="推送完成")


@ApiAutoSyncRouter.post(
    "/import-openapi",
    summary="从外部 OpenAPI 地址导入",
    response_model=ResponseSchema[dict],
)
async def import_openapi_api_auto_sync_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:sync:import"]))],
    project_id: Annotated[int, Query(description="项目ID")],
    data: ApiAutoSyncOpenApiImportSchema,
) -> JSONResponse:
    result = await ApiAutoSyncService.import_openapi_from_url_service(
        auth=auth, project_id=project_id, data=data
    )
    return SuccessResponse(data=result, msg="导入成功")


@ApiAutoSyncRouter.get(
    "/record/list",
    summary="同步任务记录列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_api_auto_sync_record_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:sync:query"]))],
    project_id: Annotated[int, Query(description="项目ID")],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> JSONResponse:
    result = await ApiAutoSyncService.get_record_list_service(auth=auth, project_id=project_id, limit=limit)
    return SuccessResponse(data=result, msg="查询同步记录成功")
