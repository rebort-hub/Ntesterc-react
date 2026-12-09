# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Body, Depends, File, Path, UploadFile
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import ResponseSchema, SuccessResponse
from app.ntesterc_core.ntesterc_base_params import PaginationQueryParam
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_core.ntesterc_router_class import OperationLogRoute

from .schema import (
    CaseGenerationAdoptSchema,
    CaseGenerationBootstrapSchema,
    CaseGenerationDraftOutSchema,
    CaseGenerationDraftQueryParam,
    CaseGenerationRejectSchema,
    CaseGenerationTaskCreateSchema,
    CaseGenerationTaskOutSchema,
    CaseGenerationTaskQueryParam,
    CaseGenerationUploadOutSchema,
)
from .service import CaseGenerationService

CaseGenerationRouter = APIRouter(
    route_class=OperationLogRoute, prefix="/generation", tags=["用例生成"]
)


@CaseGenerationRouter.get(
    "/bootstrap",
    summary="用例生成工作台配置",
    response_model=ResponseSchema[CaseGenerationBootstrapSchema],
)
async def case_generation_bootstrap_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_case_generation:task:query"]))],
) -> JSONResponse:
    result = await CaseGenerationService.bootstrap(auth=auth)
    return SuccessResponse(data=result, msg="获取配置成功")


@CaseGenerationRouter.post(
    "/sources/upload",
    summary="上传需求文档",
    response_model=ResponseSchema[CaseGenerationUploadOutSchema],
)
async def case_generation_upload_controller(
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_case_generation:task:create"]))],
    file: UploadFile = File(...),
) -> JSONResponse:
    result = await CaseGenerationService.upload_source_file(auth=auth, file=file)
    return SuccessResponse(data=result, msg="文档上传成功")


@CaseGenerationRouter.post(
    "/tasks/create",
    summary="创建并执行用例生成任务",
    response_model=ResponseSchema[CaseGenerationTaskOutSchema],
)
async def case_generation_create_task_controller(
    data: CaseGenerationTaskCreateSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_case_generation:task:create"]))],
) -> JSONResponse:
    result = await CaseGenerationService.create_task_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="用例生成任务已提交")


@CaseGenerationRouter.get(
    "/tasks/detail/{id}",
    summary="生成任务详情",
    response_model=ResponseSchema[CaseGenerationTaskOutSchema],
)
async def case_generation_task_detail_controller(
    id: Annotated[int, Path(description="任务ID")],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_case_generation:task:detail"]))],
) -> JSONResponse:
    result = await CaseGenerationService.get_task_detail_service(auth=auth, id=id)
    return SuccessResponse(data=result, msg="获取任务详情成功")


@CaseGenerationRouter.get(
    "/tasks/list",
    summary="生成任务列表",
    response_model=ResponseSchema[list[CaseGenerationTaskOutSchema]],
)
async def case_generation_task_list_controller(
    page: Annotated[PaginationQueryParam, Depends()],
    search: Annotated[CaseGenerationTaskQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_case_generation:task:query"]))],
) -> JSONResponse:
    result = await CaseGenerationService.get_task_page_service(
        auth=auth,
        page_no=page.page_no,
        page_size=page.page_size,
        search=search,
        order_by=page.order_by,
    )
    log.info("查询用例生成任务列表成功")
    return SuccessResponse(data=result, msg="查询成功")


@CaseGenerationRouter.get(
    "/drafts/list",
    summary="生成草稿列表",
    response_model=ResponseSchema[list[CaseGenerationDraftOutSchema]],
)
async def case_generation_draft_list_controller(
    search: Annotated[CaseGenerationDraftQueryParam, Depends()],
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_case_generation:draft:query"]))],
) -> JSONResponse:
    result = await CaseGenerationService.list_drafts_service(auth=auth, search=search)
    return SuccessResponse(data=result, msg="查询草稿成功")


@CaseGenerationRouter.post(
    "/drafts/adopt",
    summary="采纳草稿到项目测试用例",
    response_model=ResponseSchema[dict],
)
async def case_generation_adopt_controller(
    data: CaseGenerationAdoptSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_case_generation:draft:adopt"]))],
) -> JSONResponse:
    result = await CaseGenerationService.adopt_drafts_service(auth=auth, data=data)
    return SuccessResponse(data=result, msg="采纳成功")


@CaseGenerationRouter.post(
    "/drafts/reject",
    summary="驳回草稿",
    response_model=ResponseSchema[None],
)
async def case_generation_reject_controller(
    data: CaseGenerationRejectSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_case_generation:draft:reject"]))],
) -> JSONResponse:
    await CaseGenerationService.reject_drafts_service(auth=auth, data=data)
    return SuccessResponse(msg="已驳回")
