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
    TestCaseCreateSchema,
    TestCaseOutSchema,
    TestCaseQueryParam,
    TestCaseUpdateSchema,
)
from .service import TestCaseService

TestCaseRouter = APIRouter(route_class=OperationLogRoute, prefix="/test-case", tags=["项目测试用例"])


@TestCaseRouter.get(
    "/detail/{id}",
    summary="测试用例详情",
    response_model=ResponseSchema[TestCaseOutSchema],
)
async def get_test_case_detail_controller(
    id: Annotated[int, Path(description="测试用例ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:detail"]))],
) -> JSONResponse:
    result = await TestCaseService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取测试用例详情成功")


@TestCaseRouter.get(
    "/list",
    summary="测试用例列表",
    response_model=ResponseSchema[list[TestCaseOutSchema]],
)
async def get_test_case_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[TestCaseQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:query"]))],
) -> JSONResponse:
    result = await TestCaseService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询测试用例列表成功")
    return SuccessResponse(data=result, msg="查询测试用例列表成功")


@TestCaseRouter.post(
    "/create",
    summary="创建测试用例",
    response_model=ResponseSchema[TestCaseOutSchema],
)
async def create_test_case_controller(
    data: TestCaseCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:create"]))],
) -> JSONResponse:
    result = await TestCaseService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建测试用例成功")


@TestCaseRouter.put(
    "/update/{id}",
    summary="更新测试用例",
    response_model=ResponseSchema[TestCaseOutSchema],
)
async def update_test_case_controller(
    id: Annotated[int, Path(description="测试用例ID")],
    data: TestCaseUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:update"]))],
) -> JSONResponse:
    result = await TestCaseService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新测试用例成功")


@TestCaseRouter.delete(
    "/delete",
    summary="删除测试用例",
    response_model=ResponseSchema[None],
)
async def delete_test_case_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:delete"]))],
) -> JSONResponse:
    await TestCaseService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除测试用例成功")
