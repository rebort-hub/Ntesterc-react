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
    RequirementCreateSchema,
    RequirementOutSchema,
    RequirementQueryParam,
    RequirementUpdateSchema,
)
from .service import RequirementService

RequirementRouter = APIRouter(route_class=OperationLogRoute, prefix="/requirement", tags=["项目需求"])


@RequirementRouter.get(
    "/detail/{id}",
    summary="需求详情",
    response_model=ResponseSchema[RequirementOutSchema],
)
async def get_requirement_detail_controller(
    id: Annotated[int, Path(description="需求ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:requirement:detail"]))],
) -> JSONResponse:
    result = await RequirementService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取需求详情成功")


@RequirementRouter.get(
    "/list",
    summary="需求列表",
    response_model=ResponseSchema[list[RequirementOutSchema]],
)
async def get_requirement_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[RequirementQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:requirement:query"]))],
) -> JSONResponse:
    result = await RequirementService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询需求列表成功")
    return SuccessResponse(data=result, msg="查询需求列表成功")


@RequirementRouter.post(
    "/create",
    summary="创建需求",
    response_model=ResponseSchema[RequirementOutSchema],
)
async def create_requirement_controller(
    data: RequirementCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:requirement:create"]))],
) -> JSONResponse:
    result = await RequirementService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建需求成功")


@RequirementRouter.put(
    "/update/{id}",
    summary="更新需求",
    response_model=ResponseSchema[RequirementOutSchema],
)
async def update_requirement_controller(
    id: Annotated[int, Path(description="需求ID")],
    data: RequirementUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:requirement:update"]))],
) -> JSONResponse:
    result = await RequirementService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新需求成功")


@RequirementRouter.delete(
    "/delete",
    summary="删除需求",
    response_model=ResponseSchema[None],
)
async def delete_requirement_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:requirement:delete"]))],
) -> JSONResponse:
    await RequirementService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除需求成功")
