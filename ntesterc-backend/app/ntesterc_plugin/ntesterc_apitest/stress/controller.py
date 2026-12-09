# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Query
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import ApiAutoStressJobQueryParam, ApiAutoStressRunSchema
from .service import ApiAutoStressService

ApiAutoStressRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/stress",
    tags=["接口压测"],
)


@ApiAutoStressRouter.post(
    "/run/{request_id}",
    summary="执行接口压测",
    response_model=ResponseSchema[dict],
)
async def run_api_auto_stress_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:stress:run"]))],
    request_id: Annotated[int, Path(description="接口ID")],
    project_id: Annotated[int, Query(description="项目ID")],
    data: ApiAutoStressRunSchema,
) -> JSONResponse:
    result = await ApiAutoStressService.run_service(
        auth=auth, project_id=project_id, request_id=request_id, data=data
    )
    return SuccessResponse(data=result, msg="压测完成")


@ApiAutoStressRouter.get(
    "/job/list",
    summary="压测任务列表",
    response_model=ResponseSchema[list[dict]],
)
async def list_api_auto_stress_job_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:stress:query"]))],
    search: Annotated[ApiAutoStressJobQueryParam, Depends()],
    limit: Annotated[int, Query(ge=1, le=200, description="返回条数")] = 50,
) -> JSONResponse:
    result = await ApiAutoStressService.get_list_service(auth=auth, search=search, limit=limit)
    return SuccessResponse(data=result, msg="查询压测任务列表成功")


@ApiAutoStressRouter.get(
    "/job/detail/{id}",
    summary="压测任务详情",
    response_model=ResponseSchema[dict],
)
async def detail_api_auto_stress_job_controller(
    id: Annotated[int, Path(description="任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:stress:detail"]))],
) -> JSONResponse:
    result = await ApiAutoStressService.get_detail_service(auth=auth, job_id=id)
    return SuccessResponse(data=result, msg="获取压测任务详情成功")
