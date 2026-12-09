# -*- coding: utf-8 -*-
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
    AppMonkeyTaskCreateSchema,
    AppMonkeyTaskOutSchema,
    AppMonkeyTaskQueryParam,
    AppMonkeyTaskUpdateSchema,
)
from .service import AppMonkeyTaskService

AppMonkeyTaskRouter = APIRouter(route_class=OperationLogRoute, prefix="/monkey", tags=["APP Monkey测试"])


@AppMonkeyTaskRouter.get(
    "/detail/{id}",
    summary="Monkey 任务详情",
    response_model=ResponseSchema[AppMonkeyTaskOutSchema],
)
async def get_monkey_detail_controller(
    id: Annotated[int, Path(description="任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:monkey:detail"]))],
) -> JSONResponse:
    result = await AppMonkeyTaskService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取 Monkey 任务详情成功")


@AppMonkeyTaskRouter.get(
    "/list",
    summary="Monkey 任务列表",
    response_model=ResponseSchema[list[AppMonkeyTaskOutSchema]],
)
async def get_monkey_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[AppMonkeyTaskQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:monkey:query"]))],
) -> JSONResponse:
    result = await AppMonkeyTaskService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询 Monkey 任务列表成功")
    return SuccessResponse(data=result, msg="查询 Monkey 任务列表成功")


@AppMonkeyTaskRouter.post(
    "/create",
    summary="创建 Monkey 任务",
    response_model=ResponseSchema[AppMonkeyTaskOutSchema],
)
async def create_monkey_controller(
    data: AppMonkeyTaskCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:monkey:create"]))],
) -> JSONResponse:
    result = await AppMonkeyTaskService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建 Monkey 任务成功")


@AppMonkeyTaskRouter.put(
    "/update/{id}",
    summary="更新 Monkey 任务",
    response_model=ResponseSchema[AppMonkeyTaskOutSchema],
)
async def update_monkey_controller(
    id: Annotated[int, Path(description="任务ID")],
    data: AppMonkeyTaskUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:monkey:update"]))],
) -> JSONResponse:
    result = await AppMonkeyTaskService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新 Monkey 任务成功")


@AppMonkeyTaskRouter.delete(
    "/delete",
    summary="删除 Monkey 任务",
    response_model=ResponseSchema[None],
)
async def delete_monkey_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:monkey:delete"]))],
) -> JSONResponse:
    await AppMonkeyTaskService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除 Monkey 任务成功")


@AppMonkeyTaskRouter.post(
    "/start/{id}",
    summary="启动 Monkey 测试",
)
async def start_monkey_controller(
    id: Annotated[int, Path(description="任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:monkey:start"]))],
) -> JSONResponse:
    result = await AppMonkeyTaskService.start_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="Monkey 测试已执行")


@AppMonkeyTaskRouter.post(
    "/stop/{id}",
    summary="停止 Monkey 测试",
)
async def stop_monkey_controller(
    id: Annotated[int, Path(description="任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:monkey:stop"]))],
) -> JSONResponse:
    result = await AppMonkeyTaskService.stop_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="Monkey 测试已停止")


@AppMonkeyTaskRouter.get(
    "/status/{id}",
    summary="查询 Monkey 任务状态",
)
async def status_monkey_controller(
    id: Annotated[int, Path(description="任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apptest:monkey:status"]))],
) -> JSONResponse:
    result = await AppMonkeyTaskService.status_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="查询成功")
