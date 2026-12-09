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
    TestPlanBindCasesSchema,
    TestPlanCreateSchema,
    TestPlanDetailOutSchema,
    TestPlanOutSchema,
    TestPlanQueryParam,
    TestPlanUpdateSchema,
)
from .service import TestPlanService

TestPlanRouter = APIRouter(route_class=OperationLogRoute, prefix="/test-plan", tags=["项目测试计划"])


@TestPlanRouter.get(
    "/detail/{id}",
    summary="测试计划详情",
    response_model=ResponseSchema[TestPlanDetailOutSchema],
)
async def get_test_plan_detail_controller(
    id: Annotated[int, Path(description="测试计划ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_plan:detail"]))],
) -> JSONResponse:
    result = await TestPlanService.get_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取测试计划详情成功")


@TestPlanRouter.get(
    "/cases/{id}",
    summary="测试计划关联用例",
    response_model=ResponseSchema[list],
)
async def get_test_plan_cases_controller(
    id: Annotated[int, Path(description="测试计划ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_plan:query"]))],
) -> JSONResponse:
    result = await TestPlanService.list_cases_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="查询计划用例成功")


@TestPlanRouter.get(
    "/defects/{id}",
    summary="测试计划关联缺陷",
    response_model=ResponseSchema[list],
)
async def get_test_plan_defects_controller(
    id: Annotated[int, Path(description="测试计划ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_plan:query"]))],
) -> JSONResponse:
    result = await TestPlanService.list_defects_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="查询计划缺陷成功")


@TestPlanRouter.post(
    "/bind-cases/{id}",
    summary="绑定用例到测试计划",
    response_model=ResponseSchema[dict],
)
async def bind_test_plan_cases_controller(
    id: Annotated[int, Path(description="测试计划ID")],
    data: TestPlanBindCasesSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_plan:update"]))],
) -> JSONResponse:
    result = await TestPlanService.bind_cases_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="绑定用例成功")


@TestPlanRouter.post(
    "/unbind-cases/{id}",
    summary="从测试计划解绑用例",
    response_model=ResponseSchema[None],
)
async def unbind_test_plan_cases_controller(
    id: Annotated[int, Path(description="测试计划ID")],
    data: TestPlanBindCasesSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_plan:update"]))],
) -> JSONResponse:
    await TestPlanService.unbind_cases_service(auth=auth, id=id, data=data)
    return SuccessResponse(msg="解绑用例成功")


@TestPlanRouter.get(
    "/list",
    summary="测试计划列表",
    response_model=ResponseSchema[list[TestPlanOutSchema]],
)
async def get_test_plan_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[TestPlanQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_plan:query"]))],
) -> JSONResponse:
    result = await TestPlanService.get_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询测试计划列表成功")
    return SuccessResponse(data=result, msg="查询测试计划列表成功")


@TestPlanRouter.post(
    "/create",
    summary="创建测试计划",
    response_model=ResponseSchema[TestPlanOutSchema],
)
async def create_test_plan_controller(
    data: TestPlanCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_plan:create"]))],
) -> JSONResponse:
    result = await TestPlanService.create_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建测试计划成功")


@TestPlanRouter.put(
    "/update/{id}",
    summary="更新测试计划",
    response_model=ResponseSchema[TestPlanOutSchema],
)
async def update_test_plan_controller(
    id: Annotated[int, Path(description="测试计划ID")],
    data: TestPlanUpdateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_plan:update"]))],
) -> JSONResponse:
    result = await TestPlanService.update_service(auth=auth, id=id, data=data)
    return SuccessResponse(data=result, msg="更新测试计划成功")


@TestPlanRouter.delete(
    "/delete",
    summary="删除测试计划",
    response_model=ResponseSchema[None],
)
async def delete_test_plan_controller(
    ids: Annotated[list[int], Body(description="ID列表")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_project:test_plan:delete"]))],
) -> JSONResponse:
    await TestPlanService.delete_service(auth=auth, ids=ids)
    return SuccessResponse(msg="删除测试计划成功")
