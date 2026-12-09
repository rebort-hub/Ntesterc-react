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
    ApiAutoGlobalBundleOutSchema,
    ApiAutoGlobalBundleUpdateSchema,
    ApiAutoProjectCreateSchema,
    ApiAutoProjectOutSchema,
    ApiAutoProjectQueryParam,
    ApiAutoProjectUpdateSchema,
)
from .service import ApiAutoProjectService

ApiAutoProjectRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/project",
    tags=["自动化项目"],
)


@ApiAutoProjectRouter.get(
    "/detail/{id}",
    summary="项目详情",
    response_model=ResponseSchema[ApiAutoProjectOutSchema],
)
async def get_api_auto_project_detail_controller(
    id: Annotated[int, Path(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:project:detail"]))],
) -> JSONResponse:
    result = await ApiAutoProjectService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取项目详情成功")


@ApiAutoProjectRouter.get(
    "/list",
    summary="项目列表",
    response_model=ResponseSchema[list[ApiAutoProjectOutSchema]],
)
async def get_api_auto_project_list_controller(
    search: Annotated[ApiAutoProjectQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:project:query"]))],
) -> JSONResponse:
    result = await ApiAutoProjectService.get_list_service(auth=auth, search=search)
    log.info("查询项目列表成功")
    return SuccessResponse(data=result, msg="查询项目列表成功")


@ApiAutoProjectRouter.get(
    "/page",
    summary="项目分页",
    response_model=ResponseSchema[list[ApiAutoProjectOutSchema]],
)
async def get_api_auto_project_page_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ApiAutoProjectQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:project:query"]))],
) -> JSONResponse:
    result = await ApiAutoProjectService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    return SuccessResponse(data=result, msg="查询项目分页成功")


@ApiAutoProjectRouter.post(
    "/create",
    summary="创建项目",
    response_model=ResponseSchema[ApiAutoProjectOutSchema],
)
async def create_api_auto_project_controller(
    data: ApiAutoProjectCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:project:create"]))],
) -> JSONResponse:
    result = await ApiAutoProjectService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建项目成功")


@ApiAutoProjectRouter.put(
    "/update/{id}",
    summary="更新项目",
    response_model=ResponseSchema[ApiAutoProjectOutSchema],
)
async def update_api_auto_project_controller(
    id: Annotated[int, Path(description="项目ID")],
    data: ApiAutoProjectUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:project:update"]))],
) -> JSONResponse:
    result = await ApiAutoProjectService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新项目成功")


@ApiAutoProjectRouter.get(
    "/global-bundle",
    summary="项目全局参数",
    response_model=ResponseSchema[ApiAutoGlobalBundleOutSchema],
)
async def get_api_auto_project_global_bundle_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:project:query"]))],
) -> JSONResponse:
    result = await ApiAutoProjectService.get_global_bundle_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取项目全局参数成功")


@ApiAutoProjectRouter.put(
    "/global-bundle",
    summary="更新项目全局参数",
    response_model=ResponseSchema[ApiAutoGlobalBundleOutSchema],
)
async def put_api_auto_project_global_bundle_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    data: ApiAutoGlobalBundleUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:project:update"]))],
) -> JSONResponse:
    result = await ApiAutoProjectService.put_global_bundle_service(
        auth=auth, project_id=project_id, data=data
    )
    return SuccessResponse(data=result, msg="更新项目全局参数成功")


@ApiAutoProjectRouter.delete(
    "/delete",
    summary="删除项目",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_project_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:project:delete"]))],
) -> JSONResponse:
    await ApiAutoProjectService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除项目成功")
