# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    VersionCreateSchema,
    VersionOutSchema,
    VersionQueryParam,
    VersionUpdateSchema,
)
from .service import VersionService

VersionRouter = APIRouter(route_class=OperationLogRoute, prefix="/version", tags=["项目版本"])


@VersionRouter.get(
    "/detail/{id}",
    summary="版本详情",
    response_model=ResponseSchema[VersionOutSchema],
)
async def get_version_detail_controller(
    id: Annotated[int, Path(description="版本ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:version:detail"]))],
) -> JSONResponse:
    result = await VersionService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取版本详情成功")


@VersionRouter.get(
    "/list",
    summary="版本列表",
    response_model=ResponseSchema[list[VersionOutSchema]],
)
async def get_version_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[VersionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:version:query"]))],
) -> JSONResponse:
    result = await VersionService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询版本列表成功")
    return SuccessResponse(data=result, msg="查询版本列表成功")


@VersionRouter.post(
    "/create",
    summary="创建版本",
    response_model=ResponseSchema[VersionOutSchema],
)
async def create_version_controller(
    data: VersionCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:version:create"]))],
) -> JSONResponse:
    result = await VersionService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建版本成功")


@VersionRouter.put(
    "/update/{id}",
    summary="更新版本",
    response_model=ResponseSchema[VersionOutSchema],
)
async def update_version_controller(
    id: Annotated[int, Path(description="版本ID")],
    data: VersionUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:version:update"]))],
) -> JSONResponse:
    result = await VersionService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新版本成功")


@VersionRouter.delete(
    "/delete",
    summary="删除版本",
    response_model=ResponseSchema[None],
)
async def delete_version_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:version:delete"]))],
) -> JSONResponse:
    await VersionService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除版本成功")
