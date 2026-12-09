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
    TestCaseModuleCreateSchema,
    TestCaseModuleOutSchema,
    TestCaseModuleQueryParam,
    TestCaseModuleTreeSummarySchema,
    TestCaseModuleUpdateSchema,
)
from .service import TestCaseModuleService

TestCaseModuleRouter = APIRouter(
    route_class=OperationLogRoute, prefix="/test-case-module", tags=["项目测试用例模块"]
)


@TestCaseModuleRouter.get(
    "/detail/{id}",
    summary="用例模块详情",
    response_model=ResponseSchema[TestCaseModuleOutSchema],
)
async def get_test_case_module_detail_controller(
    id: Annotated[int, Path(description="模块ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:detail"]))],
) -> JSONResponse:
    result = await TestCaseModuleService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取用例模块详情成功")


@TestCaseModuleRouter.get(
    "/list",
    summary="用例模块列表",
    response_model=ResponseSchema[list[TestCaseModuleOutSchema]],
)
async def get_test_case_module_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[TestCaseModuleQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:query"]))],
) -> JSONResponse:
    result = await TestCaseModuleService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询用例模块列表成功")
    return SuccessResponse(data=result, msg="查询用例模块列表成功")


@TestCaseModuleRouter.get(
    "/tree",
    summary="用例模块树",
    response_model=ResponseSchema[TestCaseModuleTreeSummarySchema],
)
async def get_test_case_module_tree_controller(
    project_id: Annotated[int, Query(description="项目ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:query"]))],
) -> JSONResponse:
    result = await TestCaseModuleService.get_tree_service(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="查询用例模块树成功")


@TestCaseModuleRouter.post(
    "/create",
    summary="创建用例模块",
    response_model=ResponseSchema[TestCaseModuleOutSchema],
)
async def create_test_case_module_controller(
    data: TestCaseModuleCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:create"]))],
) -> JSONResponse:
    result = await TestCaseModuleService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建用例模块成功")


@TestCaseModuleRouter.put(
    "/update/{id}",
    summary="更新用例模块",
    response_model=ResponseSchema[TestCaseModuleOutSchema],
)
async def update_test_case_module_controller(
    id: Annotated[int, Path(description="模块ID")],
    data: TestCaseModuleUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:update"]))],
) -> JSONResponse:
    result = await TestCaseModuleService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新用例模块成功")


@TestCaseModuleRouter.delete(
    "/delete",
    summary="删除用例模块",
    response_model=ResponseSchema[None],
)
async def delete_test_case_module_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_case:delete"]))],
) -> JSONResponse:
    await TestCaseModuleService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除用例模块成功")
