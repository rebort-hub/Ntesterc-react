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
    IterationCreateSchema,
    IterationOutSchema,
    IterationQueryParam,
    IterationUpdateSchema,
)
from .service import IterationService

IterationRouter = APIRouter(route_class=OperationLogRoute, prefix="/iteration", tags=["项目迭代"])


@IterationRouter.get(
    "/detail/{id}",
    summary="迭代详情",
    response_model=ResponseSchema[IterationOutSchema],
)
async def get_iteration_detail_controller(
    id: Annotated[int, Path(description="迭代ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:iteration:detail"]))],
) -> JSONResponse:
    result = await IterationService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取迭代详情成功")


@IterationRouter.get(
    "/list",
    summary="迭代列表",
    response_model=ResponseSchema[list[IterationOutSchema]],
)
async def get_iteration_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[IterationQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:iteration:query"]))],
) -> JSONResponse:
    result = await IterationService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询迭代列表成功")
    return SuccessResponse(data=result, msg="查询迭代列表成功")


@IterationRouter.post(
    "/create",
    summary="创建迭代",
    response_model=ResponseSchema[IterationOutSchema],
)
async def create_iteration_controller(
    data: IterationCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:iteration:create"]))],
) -> JSONResponse:
    result = await IterationService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建迭代成功")


@IterationRouter.put(
    "/update/{id}",
    summary="更新迭代",
    response_model=ResponseSchema[IterationOutSchema],
)
async def update_iteration_controller(
    id: Annotated[int, Path(description="迭代ID")],
    data: IterationUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:iteration:update"]))],
) -> JSONResponse:
    result = await IterationService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新迭代成功")


@IterationRouter.delete(
    "/delete",
    summary="删除迭代",
    response_model=ResponseSchema[None],
)
async def delete_iteration_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:iteration:delete"]))],
) -> JSONResponse:
    await IterationService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除迭代成功")
