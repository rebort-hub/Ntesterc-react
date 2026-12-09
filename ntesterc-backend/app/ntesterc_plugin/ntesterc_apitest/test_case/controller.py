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
    ApiAutoTestCaseCreateSchema,
    ApiAutoTestCaseOutSchema,
    ApiAutoTestCasePagedQueryParam,
    ApiAutoTestCaseQueryParam,
    ApiAutoTestCaseRunSchema,
    ApiAutoTestCaseUpdateSchema,
)
from .service import ApiAutoTestCaseService

ApiAutoTestCaseRouter = APIRouter(
    route_class=OperationLogRoute,
    prefix="/test-case",
    tags=["接口用例"],
)


@ApiAutoTestCaseRouter.get(
    "/detail/{id}",
    summary="接口用例详情",
    response_model=ResponseSchema[ApiAutoTestCaseOutSchema],
)
async def get_api_auto_test_case_detail_controller(
    id: Annotated[int, Path(description="用例ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:detail"]))],
) -> JSONResponse:
    result = await ApiAutoTestCaseService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取接口用例详情成功")


@ApiAutoTestCaseRouter.get(
    "/list",
    summary="接口用例列表",
    response_model=ResponseSchema[list[ApiAutoTestCaseOutSchema]],
)
async def get_api_auto_test_case_list_controller(
    search: Annotated[ApiAutoTestCaseQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:query"]))],
) -> JSONResponse:
    result = await ApiAutoTestCaseService.get_list_service(auth=auth, search=search)
    log.info("查询接口用例列表成功")
    return SuccessResponse(data=result, msg="查询接口用例列表成功")


@ApiAutoTestCaseRouter.get(
    "/query",
    summary="接口用例条件分页查询",
    response_model=ResponseSchema[dict],
)
async def query_api_auto_test_case_controller(
    query: Annotated[ApiAutoTestCasePagedQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:query"]))],
) -> JSONResponse:
    result = await ApiAutoTestCaseService.get_query_service(auth=auth, query=query)
    return SuccessResponse(data=result, msg="查询接口用例成功")


@ApiAutoTestCaseRouter.get(
    "/tree-stats",
    summary="用例目录树统计",
    response_model=ResponseSchema[dict],
)
async def get_api_auto_test_case_tree_stats_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:query"]))],
) -> JSONResponse:
    result = await ApiAutoTestCaseService.get_tree_stats_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="查询用例树统计成功")


@ApiAutoTestCaseRouter.get(
    "/page",
    summary="接口用例分页",
    response_model=ResponseSchema[list[ApiAutoTestCaseOutSchema]],
)
async def get_api_auto_test_case_page_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[ApiAutoTestCaseQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:query"]))],
) -> JSONResponse:
    result = await ApiAutoTestCaseService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    return SuccessResponse(data=result, msg="查询接口用例分页成功")


@ApiAutoTestCaseRouter.post(
    "/create",
    summary="创建接口用例",
    response_model=ResponseSchema[ApiAutoTestCaseOutSchema],
)
async def create_api_auto_test_case_controller(
    data: ApiAutoTestCaseCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:create"]))],
) -> JSONResponse:
    result = await ApiAutoTestCaseService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建接口用例成功")


@ApiAutoTestCaseRouter.put(
    "/update/{id}",
    summary="更新接口用例",
    response_model=ResponseSchema[ApiAutoTestCaseOutSchema],
)
async def update_api_auto_test_case_controller(
    id: Annotated[int, Path(description="用例ID")],
    data: ApiAutoTestCaseUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:update"]))],
) -> JSONResponse:
    result = await ApiAutoTestCaseService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新接口用例成功")


@ApiAutoTestCaseRouter.post(
    "/run/{id}",
    summary="执行接口用例",
    response_model=ResponseSchema[dict],
)
async def run_api_auto_test_case_controller(
    id: Annotated[int, Path(description="用例ID")],
    data: ApiAutoTestCaseRunSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:run"]))],
) -> JSONResponse:
    result = await ApiAutoTestCaseService.run_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="执行接口用例成功")


@ApiAutoTestCaseRouter.delete(
    "/delete",
    summary="删除接口用例",
    response_model=ResponseSchema[None],
)
async def delete_api_auto_test_case_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:delete"]))],
) -> JSONResponse:
    await ApiAutoTestCaseService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除接口用例成功")
