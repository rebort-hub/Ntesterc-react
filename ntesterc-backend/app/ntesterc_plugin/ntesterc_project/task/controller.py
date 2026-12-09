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
    ProjectTaskCreateSchema,
    ProjectTaskOutSchema,
    ProjectTaskQueryParam,
    ProjectTaskUpdateSchema,
)
from .service import ProjectTaskService

ProjectTaskRouter = APIRouter(route_class=OperationLogRoute, prefix="/task", tags=["项目任务"])


@ProjectTaskRouter.get(
    "/detail/{id}",
    summary="任务详情",
    response_model=ResponseSchema[ProjectTaskOutSchema],
)
async def get_task_detail_controller(
    id: Annotated[int, Path(description="任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:task:detail"]))],
) -> JSONResponse:
    result = await ProjectTaskService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取任务详情成功")


@ProjectTaskRouter.get(
    "/list",
    summary="任务列表",
    response_model=ResponseSchema[list[ProjectTaskOutSchema]],
)
async def get_task_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ProjectTaskQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:task:query"]))],
) -> JSONResponse:
    result = await ProjectTaskService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询任务列表成功")
    return SuccessResponse(data=result, msg="查询任务列表成功")


@ProjectTaskRouter.post(
    "/create",
    summary="创建任务",
    response_model=ResponseSchema[ProjectTaskOutSchema],
)
async def create_task_controller(
    data: ProjectTaskCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:task:create"]))],
) -> JSONResponse:
    result = await ProjectTaskService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建任务成功")


@ProjectTaskRouter.put(
    "/update/{id}",
    summary="更新任务",
    response_model=ResponseSchema[ProjectTaskOutSchema],
)
async def update_task_controller(
    id: Annotated[int, Path(description="任务ID")],
    data: ProjectTaskUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:task:update"]))],
) -> JSONResponse:
    result = await ProjectTaskService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新任务成功")


@ProjectTaskRouter.delete(
    "/delete",
    summary="删除任务",
    response_model=ResponseSchema[None],
)
async def delete_task_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:task:delete"]))],
) -> JSONResponse:
    await ProjectTaskService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除任务成功")
