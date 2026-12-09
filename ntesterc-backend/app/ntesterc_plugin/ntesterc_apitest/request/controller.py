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
    ApiAutoRequestCreateSchema,
    ApiAutoRequestOutSchema,
    ApiAutoRequestQueryParam,
    ApiAutoRequestRunSchema,
    ApiAutoRequestUpdateSchema,
    ApiAutoRequestVersionOutSchema,
    ApiAutoRequestVersionTagSchema,
)
from .service import ApiAutoRequestService

ApiAutoRequestRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/request",
    tags=["HTTP接口定义"],
)


@ApiAutoRequestRouter.get(
    "/detail/{id}",
    summary="接口详情",
    response_model=ResponseSchema[ApiAutoRequestOutSchema],
)
async def get_api_auto_request_detail_controller(
    id: Annotated[int, Path(description="接口ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:detail"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取接口详情成功")


@ApiAutoRequestRouter.get(
    "/list",
    summary="接口列表",
    response_model=ResponseSchema[list[ApiAutoRequestOutSchema]],
)
async def get_api_auto_request_list_controller(
    search: Annotated[ApiAutoRequestQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:query"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.get_list_service(auth=auth, search=search)
    log.info("查询接口列表成功")
    return SuccessResponse(data=result, msg="查询接口列表成功")


@ApiAutoRequestRouter.get(
    "/page",
    summary="接口分页",
    response_model=ResponseSchema[list[ApiAutoRequestOutSchema]],
)
async def get_api_auto_request_page_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ApiAutoRequestQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:query"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    return SuccessResponse(data=result, msg="查询接口分页成功")


@ApiAutoRequestRouter.post(
    "/create",
    summary="创建接口",
    response_model=ResponseSchema[ApiAutoRequestOutSchema],
)
async def create_api_auto_request_controller(
    data: ApiAutoRequestCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:create"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建接口成功")


@ApiAutoRequestRouter.put(
    "/update/{id}",
    summary="更新接口",
    response_model=ResponseSchema[ApiAutoRequestOutSchema],
)
async def update_api_auto_request_controller(
    id: Annotated[int, Path(description="接口ID")],
    data: ApiAutoRequestUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:update"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新接口成功")


@ApiAutoRequestRouter.post(
    "/run/{id}",
    summary="执行接口",
    response_model=ResponseSchema[dict],
)
async def run_api_auto_request_controller(
    id: Annotated[int, Path(description="接口ID")],
    data: ApiAutoRequestRunSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:run"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.run_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="执行接口成功")


@ApiAutoRequestRouter.get(
    "/version/list",
    summary="接口版本列表",
    response_model=ResponseSchema[list[dict]],
)
async def get_api_auto_request_version_list_controller(
    request_id: Annotated[int, Query(description="接口ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:query"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.get_version_list_service(auth=auth, request_id=request_id)
    return SuccessResponse(data=result, msg="查询接口版本列表成功")


@ApiAutoRequestRouter.get(
    "/version/detail/{id}",
    summary="接口版本详情",
    response_model=ResponseSchema[ApiAutoRequestVersionOutSchema],
)
async def get_api_auto_request_version_detail_controller(
    id: Annotated[int, Path(description="版本ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:detail"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.get_version_detail_service(auth=auth, version_id=id)
    return SuccessResponse(data=result, msg="获取接口版本详情成功")


@ApiAutoRequestRouter.put(
    "/version/tag/{id}",
    summary="更新接口版本标签",
    response_model=ResponseSchema[ApiAutoRequestVersionOutSchema],
)
async def update_api_auto_request_version_tag_controller(
    id: Annotated[int, Path(description="版本ID")],
    data: ApiAutoRequestVersionTagSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:update"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.update_version_tag_service(auth=auth, version_id=id, data=data)
    return SuccessResponse(data=result, msg="更新接口版本标签成功")


@ApiAutoRequestRouter.get(
    "/version/compare",
    summary="接口版本对比",
    response_model=ResponseSchema[dict],
)
async def compare_api_auto_request_version_controller(
    left_id: Annotated[int, Query(description="左侧版本ID")],
    right_id: Annotated[int, Query(description="右侧版本ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:query"]))],
) -> JSONResponse:
    result = await ApiAutoRequestService.compare_version_service(
        auth=auth, left_id=left_id, right_id=right_id
    )
    return SuccessResponse(data=result, msg="接口版本对比成功")


@ApiAutoRequestRouter.delete(
    "/delete",
    summary="删除接口",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_request_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:delete"]))],
) -> JSONResponse:
    await ApiAutoRequestService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除接口成功")
