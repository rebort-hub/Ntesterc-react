# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoRunPlanCreateSchema,
    ApiAutoRunPlanExecutionQueryParam,
    ApiAutoRunPlanOutSchema,
    ApiAutoRunPlanQueryParam,
    ApiAutoRunPlanRunSchema,
    ApiAutoRunPlanUpdateSchema,
)
from .service import ApiAutoRunPlanService

ApiAutoRunPlanRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/run_plan",
    tags=["多环境计划"],
)


@ApiAutoRunPlanRouter.get("/detail/{id}", summary="执行计划详情", response_model=ResponseSchema[ApiAutoRunPlanOutSchema])
async def get_run_plan_detail(
    id: Annotated[int, Path(description="计划ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_plan:detail"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunPlanService.get_detail_service(auth, id), msg="获取成功")


@ApiAutoRunPlanRouter.get("/list", summary="执行计划列表", response_model=ResponseSchema[list[ApiAutoRunPlanOutSchema]])
async def list_run_plan(
    search: Annotated[ApiAutoRunPlanQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_plan:query"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunPlanService.get_list_service(auth, search), msg="查询成功")


@ApiAutoRunPlanRouter.post("/create", summary="创建执行计划", response_model=ResponseSchema[ApiAutoRunPlanOutSchema])
async def create_run_plan(
    data: ApiAutoRunPlanCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_plan:create"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunPlanService.create_service(auth, data), msg="创建成功")


@ApiAutoRunPlanRouter.put("/update/{id}", summary="更新执行计划", response_model=ResponseSchema[ApiAutoRunPlanOutSchema])
async def update_run_plan(
    id: Annotated[int, Path(description="计划ID")],
    data: ApiAutoRunPlanUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_plan:update"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunPlanService.update_service(auth, id, data), msg="更新成功")


@ApiAutoRunPlanRouter.delete("/delete", summary="删除执行计划", response_model=ResponseSchema[None])
async def delete_run_plan(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_plan:delete"]))],
) -> JSONResponse:
    await ApiAutoRunPlanService.delete_service(auth, ids)
    return SuccessResponse(msg="删除成功")


@ApiAutoRunPlanRouter.post("/run/{id}", summary="执行多环境计划", response_model=ResponseSchema[dict])
async def run_plan(
    id: Annotated[int, Path(description="计划ID")],
    data: ApiAutoRunPlanRunSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_plan:run"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunPlanService.run_service(auth, id, data), msg="已提交执行")


@ApiAutoRunPlanRouter.get("/execution/detail/{execution_id}", summary="计划执行详情", response_model=ResponseSchema[dict])
async def plan_execution_detail(
    execution_id: Annotated[int, Path(description="执行ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_plan:detail"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoRunPlanService.get_execution_detail_service(auth, execution_id),
        msg="获取成功",
    )


@ApiAutoRunPlanRouter.get("/execution/progress/{execution_id}", summary="计划执行进度", response_model=ResponseSchema[dict])
async def plan_execution_progress(
    execution_id: Annotated[int, Path(description="执行ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_plan:query"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoRunPlanService.get_execution_progress_service(auth, execution_id),
        msg="获取成功",
    )


@ApiAutoRunPlanRouter.get("/execution/list", summary="计划执行列表", response_model=ResponseSchema[list[dict]])
async def plan_execution_list(
    search: Annotated[ApiAutoRunPlanExecutionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_plan:query"]))],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoRunPlanService.get_execution_list_service(auth, search, limit=limit),
        msg="查询成功",
    )
