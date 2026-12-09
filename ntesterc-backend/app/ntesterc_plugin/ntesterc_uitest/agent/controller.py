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
    UiAgentCreateSchema,
    UiAgentOutSchema,
    UiAgentQueryParam,
    UiAgentUpdateSchema,
)
from .service import UiAgentService

UiAgentRouter = APIRouter(route_class=OperationLogRoute, prefix="/agent", tags=["UI测试Agent"])


@UiAgentRouter.get(
    "/detail/{id}",
    summary="测试Agent详情",
    response_model=ResponseSchema[UiAgentOutSchema],
)
async def get_agent_detail_controller(
    id: Annotated[int, Path(description="测试AgentID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:agent:detail"]))],
) -> JSONResponse:
    result = await UiAgentService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取测试Agent详情成功")


@UiAgentRouter.get(
    "/list",
    summary="测试Agent列表",
    response_model=ResponseSchema[list[UiAgentOutSchema]],
)
async def get_agent_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[UiAgentQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:agent:query"]))],
) -> JSONResponse:
    result = await UiAgentService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询测试Agent列表成功")
    return SuccessResponse(data=result, msg="查询测试Agent列表成功")


@UiAgentRouter.post(
    "/create",
    summary="创建测试Agent",
    response_model=ResponseSchema[UiAgentOutSchema],
)
async def create_agent_controller(
    data: UiAgentCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:agent:create"]))],
) -> JSONResponse:
    result = await UiAgentService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建测试Agent成功")


@UiAgentRouter.put(
    "/update/{id}",
    summary="更新测试Agent",
    response_model=ResponseSchema[UiAgentOutSchema],
)
async def update_agent_controller(
    id: Annotated[int, Path(description="测试AgentID")],
    data: UiAgentUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:agent:update"]))],
) -> JSONResponse:
    result = await UiAgentService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新测试Agent成功")


@UiAgentRouter.delete(
    "/delete",
    summary="删除测试Agent",
    response_model=ResponseSchema[None],
)
async def delete_agent_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_uitest:agent:delete"]))],
) -> JSONResponse:
    await UiAgentService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除测试Agent成功")
