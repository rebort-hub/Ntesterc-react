# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoAuthProfileCreateSchema,
    ApiAutoAuthProfileOutSchema,
    ApiAutoAuthProfileQueryParam,
    ApiAutoAuthProfileUpdateSchema,
)
from .service import ApiAutoAuthProfileService

ApiAutoAuthProfileRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/auth-profile",
    tags=["鉴权配置"],
)


@ApiAutoAuthProfileRouter.get(
    "/detail/{id}",
    summary="鉴权配置详情",
    response_model=ResponseSchema[ApiAutoAuthProfileOutSchema],
)
async def get_api_auto_auth_profile_detail_controller(
    id: Annotated[int, Path(description="鉴权配置ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:auth_profile:detail"]))],
) -> JSONResponse:
    result = await ApiAutoAuthProfileService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取鉴权配置详情成功")


@ApiAutoAuthProfileRouter.get(
    "/list",
    summary="鉴权配置列表",
    response_model=ResponseSchema[list[ApiAutoAuthProfileOutSchema]],
)
async def get_api_auto_auth_profile_list_controller(
    search: Annotated[ApiAutoAuthProfileQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:auth_profile:query"]))],
) -> JSONResponse:
    result = await ApiAutoAuthProfileService.get_list_service(auth=auth, search=search)
    log.info("查询鉴权配置列表成功")
    return SuccessResponse(data=result, msg="查询鉴权配置列表成功")


@ApiAutoAuthProfileRouter.get(
    "/page",
    summary="鉴权配置分页",
    response_model=ResponseSchema[list[ApiAutoAuthProfileOutSchema]],
)
async def get_api_auto_auth_profile_page_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ApiAutoAuthProfileQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:auth_profile:query"]))],
) -> JSONResponse:
    result = await ApiAutoAuthProfileService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    return SuccessResponse(data=result, msg="查询鉴权配置分页成功")


@ApiAutoAuthProfileRouter.get(
    "/linked-requests",
    summary="关联该鉴权的接口列表",
    response_model=ResponseSchema[list[dict]],
)
async def get_api_auto_auth_profile_linked_requests_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth_profile_id: Annotated[int, Query(description="鉴权配置ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:auth_profile:query"]))],
) -> JSONResponse:
    result = await ApiAutoAuthProfileService.get_linked_requests_service(
        auth=auth, project_id=project_id, auth_profile_id=auth_profile_id
    )
    return SuccessResponse(data=result, msg="查询关联接口成功")


@ApiAutoAuthProfileRouter.get(
    "/usage-records",
    summary="鉴权使用记录",
    response_model=ResponseSchema[list[dict]],
)
async def get_api_auto_auth_profile_usage_records_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth_profile_id: Annotated[int, Query(description="鉴权配置ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:auth_profile:query"]))],
) -> JSONResponse:
    result = await ApiAutoAuthProfileService.get_usage_records_service(
        auth=auth, project_id=project_id, auth_profile_id=auth_profile_id
    )
    return SuccessResponse(data=result, msg="查询使用记录成功")


@ApiAutoAuthProfileRouter.get(
    "/operation-logs",
    summary="鉴权操作日志",
    response_model=ResponseSchema[list[dict]],
)
async def get_api_auto_auth_profile_operation_logs_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth_profile_id: Annotated[int, Query(description="鉴权配置ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:auth_profile:query"]))],
) -> JSONResponse:
    result = await ApiAutoAuthProfileService.get_operation_logs_service(
        auth=auth, project_id=project_id, auth_profile_id=auth_profile_id
    )
    return SuccessResponse(data=result, msg="查询操作日志成功")


@ApiAutoAuthProfileRouter.post(
    "/create",
    summary="创建鉴权配置",
    response_model=ResponseSchema[ApiAutoAuthProfileOutSchema],
)
async def create_api_auto_auth_profile_controller(
    data: ApiAutoAuthProfileCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:auth_profile:create"]))],
) -> JSONResponse:
    result = await ApiAutoAuthProfileService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建鉴权配置成功")


@ApiAutoAuthProfileRouter.put(
    "/update/{id}",
    summary="更新鉴权配置",
    response_model=ResponseSchema[ApiAutoAuthProfileOutSchema],
)
async def update_api_auto_auth_profile_controller(
    id: Annotated[int, Path(description="鉴权配置ID")],
    data: ApiAutoAuthProfileUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:auth_profile:update"]))],
) -> JSONResponse:
    result = await ApiAutoAuthProfileService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新鉴权配置成功")


@ApiAutoAuthProfileRouter.delete(
    "/delete",
    summary="删除鉴权配置",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_auth_profile_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:auth_profile:delete"]))],
) -> JSONResponse:
    await ApiAutoAuthProfileService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除鉴权配置成功")
