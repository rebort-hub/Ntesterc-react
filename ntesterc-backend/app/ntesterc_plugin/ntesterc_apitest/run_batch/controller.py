# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    ApiAutoRunBatchCreateSchema,
    ApiAutoRunBatchExecutionQueryParam,
    ApiAutoRunBatchOutSchema,
    ApiAutoRunBatchQueryParam,
    ApiAutoRunBatchRunSchema,
    ApiAutoRunBatchUpdateSchema,
)
from .service import ApiAutoRunBatchService

ApiAutoRunBatchRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/run_batch",
    tags=["批量作业"],
)


@ApiAutoRunBatchRouter.get("/detail/{id}", summary="批量作业详情", response_model=ResponseSchema[ApiAutoRunBatchOutSchema])
async def get_run_batch_detail(
    id: Annotated[int, Path(description="作业ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:detail"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunBatchService.get_detail_service(auth, id), msg="获取成功")


@ApiAutoRunBatchRouter.get("/list", summary="批量作业列表", response_model=ResponseSchema[list[ApiAutoRunBatchOutSchema]])
async def list_run_batch(
    search: Annotated[ApiAutoRunBatchQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:query"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunBatchService.get_list_service(auth, search), msg="查询成功")


@ApiAutoRunBatchRouter.post("/create", summary="创建批量作业", response_model=ResponseSchema[ApiAutoRunBatchOutSchema])
async def create_run_batch(
    data: ApiAutoRunBatchCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:create"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunBatchService.create_service(auth, data), msg="创建成功")


@ApiAutoRunBatchRouter.put("/update/{id}", summary="更新批量作业", response_model=ResponseSchema[ApiAutoRunBatchOutSchema])
async def update_run_batch(
    id: Annotated[int, Path(description="作业ID")],
    data: ApiAutoRunBatchUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:update"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunBatchService.update_service(auth, id, data), msg="更新成功")


@ApiAutoRunBatchRouter.delete("/delete", summary="删除批量作业", response_model=ResponseSchema[None])
async def delete_run_batch(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:delete"]))],
) -> JSONResponse:
    await ApiAutoRunBatchService.delete_service(auth, ids)
    return SuccessResponse(msg="删除成功")


@ApiAutoRunBatchRouter.post("/run/{id}", summary="执行批量作业", response_model=ResponseSchema[dict])
async def run_batch(
    id: Annotated[int, Path(description="作业ID")],
    data: ApiAutoRunBatchRunSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:run"]))],
) -> JSONResponse:
    return SuccessResponse(data=await ApiAutoRunBatchService.run_service(auth, id, data), msg="已提交执行")


@ApiAutoRunBatchRouter.post("/execution/cancel/{execution_id}", summary="取消批量作业执行", response_model=ResponseSchema[dict])
async def cancel_batch_execution(
    execution_id: Annotated[int, Path(description="执行ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:cancel"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoRunBatchService.cancel_execution_service(auth, execution_id),
        msg="已请求取消",
    )


@ApiAutoRunBatchRouter.get("/execution/detail/{execution_id}", summary="批量作业执行详情", response_model=ResponseSchema[dict])
async def batch_execution_detail(
    execution_id: Annotated[int, Path(description="执行ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:detail"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoRunBatchService.get_execution_detail_service(auth, execution_id),
        msg="获取成功",
    )


@ApiAutoRunBatchRouter.get("/execution/progress/{execution_id}", summary="批量作业执行进度", response_model=ResponseSchema[dict])
async def batch_execution_progress(
    execution_id: Annotated[int, Path(description="执行ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:query"]))],
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoRunBatchService.get_execution_progress_service(auth, execution_id),
        msg="获取成功",
    )


@ApiAutoRunBatchRouter.get("/execution/list", summary="批量作业执行列表", response_model=ResponseSchema[list[dict]])
async def batch_execution_list(
    search: Annotated[ApiAutoRunBatchExecutionQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:run_batch:query"]))],
    limit: Annotated[int, Query(ge=1, le=200)] = 50,
) -> JSONResponse:
    return SuccessResponse(
        data=await ApiAutoRunBatchService.get_execution_list_service(auth, search, limit=limit),
        msg="查询成功",
    )
