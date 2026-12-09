# @author: ntesterc

from typing import Annotated

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import SuccessResponse
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log

from .schema import (
    ApiAutoAiAdoptCasesSchema,
    ApiAutoAiAdoptPytestSchema,
    ApiAutoAiApplyAssertionsSchema,
    ApiAutoAiApplyRepairPatchSchema,
    ApiAutoAiFailedCasesQueryParam,
    ApiAutoAiGenerateAssertionsSchema,
    ApiAutoAiGenerateCasesSchema,
    ApiAutoAiGenerateRepairPatchSchema,
    ApiAutoAiOrchestrationBootstrapQueryParam,
    ApiAutoAiWorkspaceDraftQueryParam,
)
from .draft_service import ApiAutoAiWorkspaceDraftService
from .pytest_artifacts_service import ApiAutoAiPytestArtifactsService
from .service import ApiAutoAiOrchestrationService
from .workspace_service import ApiAutoAiWorkspaceService

ApiAutoAiOrchestrationRouter = APIRouter(prefix="/ai-orchestration", tags=["接口自动化-AI编排"])


@ApiAutoAiOrchestrationRouter.get(
    "/bootstrap",
    summary="获取 AI 编排启动配置",
    description="返回主编排智能体、快捷提示、子智能体及项目上下文",
)
async def get_ai_orchestration_bootstrap_controller(
    search: ApiAutoAiOrchestrationBootstrapQueryParam = Depends(),
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:test_case:query"])),
) -> JSONResponse:
    result = await ApiAutoAiOrchestrationService.get_bootstrap_service(
        auth=auth,
        project_id=search.project_id,
    )
    log.info("获取 AI 编排启动配置: project_id=%s", search.project_id)
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.get(
    "/project-context/{project_id}",
    summary="获取项目 AI 上下文",
    description="返回接口自动化项目的 OpenAPI、环境、仓库路径等 AI 编排上下文",
)
async def get_ai_orchestration_project_context_controller(
    project_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:test_case:query"])),
) -> JSONResponse:
    result = await ApiAutoAiOrchestrationService.get_project_context(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.get(
    "/requests",
    summary="获取项目接口列表",
    description="AI 工作台选择接口",
)
async def list_ai_workspace_requests_controller(
    project_id: int,
    folder_id: int | None = None,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:request:query"])),
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.list_requests(
        auth=auth,
        project_id=project_id,
        folder_id=folder_id,
    )
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.get(
    "/requests/{request_id}/preview",
    summary="获取接口预览",
)
async def get_ai_workspace_request_preview_controller(
    request_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:request:query"])),
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.get_request_preview(auth=auth, request_id=request_id)
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.post(
    "/generate-cases",
    summary="AI 生成接口用例",
)
async def generate_ai_cases_controller(
    data: ApiAutoAiGenerateCasesSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:create"]))],
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.generate_cases(auth=auth, data=data)
    return SuccessResponse(data=result, msg="生成成功")


@ApiAutoAiOrchestrationRouter.post(
    "/generate-assertions",
    summary="AI 生成断言",
)
async def generate_ai_assertions_controller(
    data: ApiAutoAiGenerateAssertionsSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:create"]))],
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.generate_assertions(auth=auth, data=data)
    return SuccessResponse(data=result, msg="生成成功")


@ApiAutoAiOrchestrationRouter.get(
    "/failed-cases",
    summary="失败用例列表",
)
async def list_ai_failed_cases_controller(
    search: ApiAutoAiFailedCasesQueryParam = Depends(),
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:run_log:query"])),
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.list_failed_cases(
        auth=auth,
        project_id=search.project_id,
        keyword=search.keyword,
        limit=search.limit,
    )
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.get(
    "/failed-cases/{run_log_id}/detail",
    summary="失败详情与分析",
)
async def get_ai_failed_case_detail_controller(
    run_log_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:run_log:query"])),
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.get_failure_detail(auth=auth, run_log_id=run_log_id)
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.post(
    "/generate-repair-patch",
    summary="生成修复补丁",
    description="基于失败执行记录与用例配置生成修复建议",
)
async def generate_ai_repair_patch_controller(
    data: ApiAutoAiGenerateRepairPatchSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:update"]))],
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.generate_repair_patch(auth=auth, data=data)
    return SuccessResponse(data=result, msg="生成成功")


@ApiAutoAiOrchestrationRouter.post(
    "/apply-repair-patch",
    summary="应用修复补丁",
    description="将修复补丁写入关联测试用例",
)
async def apply_ai_repair_patch_controller(
    data: ApiAutoAiApplyRepairPatchSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:update"]))],
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.apply_repair_patch(auth=auth, data=data)
    return SuccessResponse(data=result, msg="应用成功")


@ApiAutoAiOrchestrationRouter.post(
    "/apply-assertions",
    summary="应用 AI 生成断言",
    description="将断言写入接口定义，并可选同步关联用例",
)
async def apply_ai_assertions_controller(
    data: ApiAutoAiApplyAssertionsSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:request:update"]))],
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.apply_assertions(auth=auth, data=data)
    return SuccessResponse(data=result, msg="应用成功")


@ApiAutoAiOrchestrationRouter.post(
    "/adopt-cases",
    summary="采纳 AI 生成用例",
    description="保存到用例管理目录或集合管理",
)
async def adopt_ai_cases_controller(
    data: ApiAutoAiAdoptCasesSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:create"]))],
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.adopt_cases(auth=auth, data=data)
    return SuccessResponse(data=result, msg="采纳成功")


@ApiAutoAiOrchestrationRouter.get(
    "/workspace-drafts",
    summary="AI 工作台草稿列表",
    description="获取编排或面板生成的待处理用例草稿",
)
async def list_ai_workspace_drafts_controller(
    search: ApiAutoAiWorkspaceDraftQueryParam = Depends(),
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:test_case:query"])),
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceDraftService.list_drafts(
        auth=auth,
        project_id=search.project_id,
        draft_type=search.draft_type,
        source=search.source,
        draft_status=search.draft_status,
        limit=search.limit,
    )
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.get(
    "/workspace-drafts/{draft_id}/cases",
    summary="载入草稿用例",
)
async def import_ai_workspace_draft_cases_controller(
    draft_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:test_case:query"])),
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceService.import_draft_cases(auth=auth, draft_id=draft_id)
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.get(
    "/workspace-drafts/{draft_id}/pytest",
    summary="pytest 脚本预览",
)
async def preview_ai_workspace_pytest_controller(
    draft_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:test_case:query"])),
) -> JSONResponse:
    result = await ApiAutoAiWorkspaceDraftService.get_pytest_preview(auth=auth, draft_id=draft_id)
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.post(
    "/workspace-drafts/{draft_id}/dismiss",
    summary="忽略草稿",
)
async def dismiss_ai_workspace_draft_controller(
    draft_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:test_case:update"])),
) -> JSONResponse:
    await ApiAutoAiWorkspaceDraftService.dismiss_draft(auth=auth, draft_id=draft_id)
    return SuccessResponse(data=None, msg="已忽略")


@ApiAutoAiOrchestrationRouter.get(
    "/pytest-artifacts",
    summary="pytest 脚本与报告目录",
    description="读取 API_TEST_DIR 下当前项目的 test_*.py 与 reports/*.html",
)
async def list_ai_pytest_artifacts_controller(
    project_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:test_case:query"])),
) -> JSONResponse:
    result = await ApiAutoAiPytestArtifactsService.list_artifacts(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.get(
    "/pytest-artifacts/preview",
    summary="预览 pytest 脚本或报告文件",
)
async def preview_ai_pytest_artifact_controller(
    project_id: int,
    relative_path: str,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_apitest:test_case:query"])),
) -> JSONResponse:
    result = await ApiAutoAiPytestArtifactsService.preview_file(
        auth=auth,
        project_id=project_id,
        relative_path=relative_path,
    )
    return SuccessResponse(data=result, msg="获取成功")


@ApiAutoAiOrchestrationRouter.post(
    "/adopt-pytest",
    summary="采纳 pytest 脚本为用例",
    description="从项目测试目录读取脚本文件并创建 Python 执行模式用例",
)
async def adopt_ai_pytest_controller(
    data: ApiAutoAiAdoptPytestSchema,
    auth: Annotated[AuthSchema, Depends(AuthPermission(["ntesterc_apitest:test_case:create"]))],
) -> JSONResponse:
    result = await ApiAutoAiPytestArtifactsService.adopt_script(
        auth=auth,
        project_id=data.project_id,
        relative_path=data.relative_path,
        folder_id=data.folder_id,
        name=data.name,
        mark_active=data.mark_active,
    )
    return SuccessResponse(data=result, msg="采纳成功")
