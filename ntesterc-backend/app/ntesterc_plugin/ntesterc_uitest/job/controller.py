# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, BackgroundTasks, Body, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    UiJobCreateSchema,
    UiJobExecuteSchema,
    UiJobListOutSchema,
    UiJobOutSchema,
    UiJobQueryParam,
    UiJobRunSchema,
    UiJobUpdateSchema,
)
from .service import UiJobService

UiJobRouter = APIRouter(route_class=OperationLogRoute, prefix="/job", tags=["UI执行任务"])


@UiJobRouter.get(
    "/detail/{id}",
    summary="执行任务详情",
    response_model=ResponseSchema[UiJobOutSchema],
)
async def get_job_detail_controller(
    id: Annotated[int, Path(description="执行任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:detail"]))],
) -> JSONResponse:
    result = await UiJobService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取执行任务详情成功")


@UiJobRouter.get(
    "/list",
    summary="执行任务列表",
    response_model=ResponseSchema[list[UiJobListOutSchema]],
)
async def get_job_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[UiJobQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:query"]))],
) -> JSONResponse:
    result = await UiJobService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询执行任务列表成功")
    return SuccessResponse(data=result, msg="查询执行任务列表成功")


@UiJobRouter.post(
    "/create",
    summary="创建执行任务",
    response_model=ResponseSchema[UiJobOutSchema],
)
async def create_job_controller(
    data: UiJobCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:create"]))],
) -> JSONResponse:
    result = await UiJobService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建执行任务成功")


@UiJobRouter.put(
    "/update/{id}",
    summary="更新执行任务",
    response_model=ResponseSchema[UiJobOutSchema],
)
async def update_job_controller(
    id: Annotated[int, Path(description="执行任务ID")],
    data: UiJobUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:update"]))],
) -> JSONResponse:
    result = await UiJobService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新执行任务成功")


@UiJobRouter.post(
    "/restore/{id}",
    summary="从回收站恢复执行任务",
    response_model=ResponseSchema[UiJobOutSchema],
)
async def restore_job_controller(
    id: Annotated[int, Path(description="执行任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:update"]))],
) -> JSONResponse:
    result = await UiJobService.restore_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="恢复执行任务成功")


@UiJobRouter.delete(
    "/delete",
    summary="删除执行任务",
    response_model=ResponseSchema[None],
)
async def delete_job_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:delete"]))],
    permanent: Annotated[bool, Query(description="是否永久删除")] = False,
) -> JSONResponse:
    await UiJobService.delete_service(auth=auth, ids=ids, permanent=permanent)
    return SuccessResponse(msg="删除执行任务成功" if permanent else "执行任务已移入回收站")


@UiJobRouter.post(
    "/run/{id}",
    summary="派发执行任务",
    response_model=ResponseSchema[UiJobOutSchema],
)
async def run_job_controller(
    id: Annotated[int, Path(description="执行任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:run"]))],
    background_tasks: BackgroundTasks,
    agent_id: Annotated[int | None, Query(description="指定 Agent ID（兼容旧版）")] = None,
    body: UiJobRunSchema | None = Body(default=None),
) -> JSONResponse:
    result = await UiJobService.run_service(
        auth=auth, id=id, agent_id=agent_id, options=body, background_tasks=background_tasks
    )
    return SuccessResponse(data=result, msg="任务已派发")


@UiJobRouter.post(
    "/execute",
    summary="创建并执行用例",
    response_model=ResponseSchema[UiJobOutSchema],
)
async def execute_job_controller(
    data: UiJobExecuteSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:run"]))],
    background_tasks: BackgroundTasks,
) -> JSONResponse:
    result = await UiJobService.execute_service(auth=auth, data=data, background_tasks=background_tasks)
    return SuccessResponse(data=result, msg="执行任务已创建并开始运行")


@UiJobRouter.get(
    "/runtime/{id}",
    summary="执行任务运行时（步骤/日志）",
    response_model=ResponseSchema[dict],
)
async def get_job_runtime_controller(
    id: Annotated[int, Path(description="执行任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:detail"]))],
) -> JSONResponse:
    result = await UiJobService.get_runtime_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取运行时数据成功")


@UiJobRouter.post(
    "/terminate/{id}",
    summary="终止执行任务",
    response_model=ResponseSchema[dict],
)
async def terminate_job_controller(
    id: Annotated[int, Path(description="执行任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:job:update"]))],
) -> JSONResponse:
    result = await UiJobService.terminate_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="任务已终止")
