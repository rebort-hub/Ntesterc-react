# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoPortalCoverageCreateSchema,
    ApiAutoPortalCoverageOutSchema,
    ApiAutoPortalCoverageQueryParam,
    ApiAutoPortalCoverageUpdateSchema,
)
from .service import ApiAutoPortalCoverageService

ApiAutoPortalCoverageRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/portal-coverage",
    tags=["WebPortal 覆盖率"],
)


@ApiAutoPortalCoverageRouter.get(
    "/list",
    summary="覆盖率报告列表",
    response_model=ResponseSchema[list[ApiAutoPortalCoverageOutSchema]],
)
async def list_api_auto_portal_coverage_controller(
    search: Annotated[ApiAutoPortalCoverageQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:portal_coverage:query"]))],
) -> JSONResponse:
    result = await ApiAutoPortalCoverageService.get_list_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询覆盖率报告成功")


@ApiAutoPortalCoverageRouter.get(
    "/detail/{id}",
    summary="覆盖率报告详情",
    response_model=ResponseSchema[ApiAutoPortalCoverageOutSchema],
)
async def detail_api_auto_portal_coverage_controller(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:portal_coverage:detail"]))],
) -> JSONResponse:
    result = await ApiAutoPortalCoverageService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取覆盖率报告详情成功")


@ApiAutoPortalCoverageRouter.post(
    "/create",
    summary="创建覆盖率报告",
    response_model=ResponseSchema[ApiAutoPortalCoverageOutSchema],
)
async def create_api_auto_portal_coverage_controller(
    data: ApiAutoPortalCoverageCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:portal_coverage:create"]))],
) -> JSONResponse:
    result = await ApiAutoPortalCoverageService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建覆盖率报告成功")


@ApiAutoPortalCoverageRouter.put(
    "/update/{id}",
    summary="更新覆盖率报告",
    response_model=ResponseSchema[ApiAutoPortalCoverageOutSchema],
)
async def update_api_auto_portal_coverage_controller(
    id: Annotated[int, Path(description="ID")],
    data: ApiAutoPortalCoverageUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:portal_coverage:update"]))],
) -> JSONResponse:
    result = await ApiAutoPortalCoverageService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新覆盖率报告成功")


@ApiAutoPortalCoverageRouter.delete(
    "/delete",
    summary="删除覆盖率报告",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_portal_coverage_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:portal_coverage:delete"]))],
) -> JSONResponse:
    await ApiAutoPortalCoverageService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除覆盖率报告成功")


@ApiAutoPortalCoverageRouter.post(
    "/sync/{id}",
    summary="从 WebPortal 同步覆盖率",
    response_model=ResponseSchema[dict],
)
async def sync_api_auto_portal_coverage_controller(
    id: Annotated[int, Path(description="ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:portal_coverage:sync"]))],
) -> JSONResponse:
    result = await ApiAutoPortalCoverageService.sync_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="同步覆盖率成功")
