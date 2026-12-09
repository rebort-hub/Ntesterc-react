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
    ProjectCreateSchema,
    ProjectOutSchema,
    ProjectQueryParam,
    ProjectUpdateSchema,
)
from .service import ProjectService

ProjectRouter = APIRouter(route_class=OperationLogRoute, prefix="/project", tags=["项目"])


@ProjectRouter.get(
    "/detail/{id}",
    summary="项目详情",
    response_model=ResponseSchema[ProjectOutSchema],
)
async def get_project_detail_controller(
    id: Annotated[int, Path(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:project:detail"]))],
) -> JSONResponse:
    result = await ProjectService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取项目详情成功")


@ProjectRouter.get(
    "/list",
    summary="项目列表",
    response_model=ResponseSchema[list[ProjectOutSchema]],
)
async def get_project_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ProjectQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:project:query"]))],
) -> JSONResponse:
    result = await ProjectService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询项目列表成功")
    return SuccessResponse(data=result, msg="查询项目列表成功")


@ProjectRouter.post(
    "/create",
    summary="创建项目",
    response_model=ResponseSchema[ProjectOutSchema],
)
async def create_project_controller(
    data: ProjectCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:project:create"]))],
) -> JSONResponse:
    result = await ProjectService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建项目成功")


@ProjectRouter.put(
    "/update/{id}",
    summary="更新项目",
    response_model=ResponseSchema[ProjectOutSchema],
)
async def update_project_controller(
    id: Annotated[int, Path(description="项目ID")],
    data: ProjectUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:project:update"]))],
) -> JSONResponse:
    result = await ProjectService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新项目成功")


@ProjectRouter.delete(
    "/delete",
    summary="删除项目",
    response_model=ResponseSchema[None],
)
async def delete_project_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:project:delete"]))],
) -> JSONResponse:
    await ProjectService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除项目成功")
