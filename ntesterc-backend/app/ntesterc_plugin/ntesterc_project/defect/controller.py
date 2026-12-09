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
    DefectCreateSchema,
    DefectOutSchema,
    DefectQueryParam,
    DefectStatsOutSchema,
    DefectUpdateSchema,
)
from .service import DefectService

DefectRouter = APIRouter(route_class=OperationLogRoute, prefix="/defect", tags=["项目缺陷"])


@DefectRouter.get(
    "/stats",
    summary="缺陷列表统计",
    response_model=ResponseSchema[DefectStatsOutSchema],
)
async def get_defect_stats_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:defect:query"]))],
    project_id: Annotated[int | None, Query(description="项目ID")] = None,
) -> JSONResponse:
    result = await DefectService.get_stats_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取缺陷统计成功")


@DefectRouter.get(
    "/detail/{id}",
    summary="缺陷详情",
    response_model=ResponseSchema[DefectOutSchema],
)
async def get_defect_detail_controller(
    id: Annotated[int, Path(description="缺陷ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:defect:detail"]))],
) -> JSONResponse:
    result = await DefectService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取缺陷详情成功")


@DefectRouter.get(
    "/list",
    summary="缺陷列表",
    response_model=ResponseSchema[list[DefectOutSchema]],
)
async def get_defect_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[DefectQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:defect:query"]))],
) -> JSONResponse:
    result = await DefectService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询缺陷列表成功")
    return SuccessResponse(data=result, msg="查询缺陷列表成功")


@DefectRouter.post(
    "/create",
    summary="创建缺陷",
    response_model=ResponseSchema[DefectOutSchema],
)
async def create_defect_controller(
    data: DefectCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:defect:create"]))],
) -> JSONResponse:
    result = await DefectService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建缺陷成功")


@DefectRouter.put(
    "/update/{id}",
    summary="更新缺陷",
    response_model=ResponseSchema[DefectOutSchema],
)
async def update_defect_controller(
    id: Annotated[int, Path(description="缺陷ID")],
    data: DefectUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:defect:update"]))],
) -> JSONResponse:
    result = await DefectService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新缺陷成功")


@DefectRouter.delete(
    "/delete",
    summary="删除缺陷",
    response_model=ResponseSchema[None],
)
async def delete_defect_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:defect:delete"]))],
) -> JSONResponse:
    await DefectService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除缺陷成功")
