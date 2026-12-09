# @author: ntesterc

from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_common.ntesterc_response import SuccessResponse
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_deps import AuthPermission
from app.ntesterc_core.ntesterc_logging import log

from .draft_service import UiAutoAiWorkspaceDraftService
from .prompt_rule.schema import (
    UiAutoAiPromptRuleCreateSchema,
    UiAutoAiPromptRuleQueryParam,
    UiAutoAiPromptRuleUpdateSchema,
)
from .prompt_rule.service import UiAutoAiPromptRuleService
from .schema import (
    UiAutoAiAdoptDraftSchema,
    UiAutoAiFailedJobsQueryParam,
    UiAutoAiImportElementsSchema,
    UiAutoAiOrchestrationBootstrapQueryParam,
    UiAutoAiRenderTemplateSchema,
    UiAutoAiRunPlaywrightSpecSchema,
    UiAutoAiSaveDraftSchema,
    UiAutoAiWorkspaceDraftQueryParam,
)
from .playwright_spec_service import UiAutoAiPlaywrightSpecService
from .element_import_service import UiAutoAiElementImportService
from .service import UiAutoAiOrchestrationService
from .workspace_service import UiAutoAiWorkspaceService

UiAutoAiOrchestrationRouter = APIRouter(prefix="/ai-orchestration", tags=["UI自动化-AI编排"])


@UiAutoAiOrchestrationRouter.get(
    "/bootstrap",
    summary="获取 UI AI 编排启动配置",
    description="返回主编排智能体、快捷提示、子智能体、MCP 状态及项目上下文",
)
async def get_ui_ai_orchestration_bootstrap_controller(
    search: UiAutoAiOrchestrationBootstrapQueryParam = Depends(),
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiOrchestrationService.get_bootstrap_service(
        auth=auth,
        project_id=search.project_id,
    )
    log.info("获取 UI AI 编排启动配置: project_id=%s", search.project_id)
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.get(
    "/project-context/{project_id}",
    summary="获取 UI 项目 AI 上下文",
)
async def get_ui_ai_orchestration_project_context_controller(
    project_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiOrchestrationService.get_project_context(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.get(
    "/mcp-servers",
    summary="获取 UI 编排绑定的平台 MCP 服务",
    description="从 ai_mcp 模块读取已配置/已绑定的 MCP 服务状态",
)
async def get_ui_ai_mcp_servers_controller(
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiOrchestrationService.get_mcp_servers_service(auth=auth)
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.get(
    "/prompt-templates",
    summary="获取 UI 约束提示词模板目录",
)
async def get_ui_ai_prompt_templates_controller(
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiPromptRuleService.build_catalog(auth)
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.post(
    "/render-template",
    summary="渲染约束提示词模板",
)
async def render_ui_ai_prompt_template_controller(
    data: UiAutoAiRenderTemplateSchema,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    try:
        rendered = await UiAutoAiPromptRuleService.render_template(auth, data.template_id, data.variables)
    except CustomException as exc:
        raise exc
    return SuccessResponse(data={"template_id": data.template_id, "rendered": rendered}, msg="渲染成功")


@UiAutoAiOrchestrationRouter.get(
    "/prompt-rules",
    summary="获取 UI AI 提示词规则列表",
)
async def list_ui_ai_prompt_rules_controller(
    search: UiAutoAiPromptRuleQueryParam = Depends(),
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiPromptRuleService.list_rules(
        auth=auth,
        rule_type=search.rule_type,
        status=search.status or "0",
        keyword=search.keyword,
    )
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.post(
    "/prompt-rules",
    summary="创建 UI AI 提示词规则",
)
async def create_ui_ai_prompt_rule_controller(
    data: UiAutoAiPromptRuleCreateSchema,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:update"])),
) -> JSONResponse:
    result = await UiAutoAiPromptRuleService.create_rule(auth=auth, data=data)
    return SuccessResponse(data=result, msg="创建成功")


@UiAutoAiOrchestrationRouter.put(
    "/prompt-rules/{rule_id}",
    summary="更新 UI AI 提示词规则",
)
async def update_ui_ai_prompt_rule_controller(
    rule_id: int,
    data: UiAutoAiPromptRuleUpdateSchema,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:update"])),
) -> JSONResponse:
    result = await UiAutoAiPromptRuleService.update_rule(auth=auth, rule_id=rule_id, data=data)
    return SuccessResponse(data=result, msg="更新成功")


@UiAutoAiOrchestrationRouter.post(
    "/import-elements",
    summary="导入 AI 探索元素到元素库",
)
async def import_ui_ai_elements_controller(
    data: UiAutoAiImportElementsSchema,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:create"])),
) -> JSONResponse:
    result = await UiAutoAiElementImportService.import_elements(
        auth=auth,
        project_id=data.project_id,
        page_name=data.page_name,
        elements=data.elements,
        skip_duplicates=data.skip_duplicates,
    )
    return SuccessResponse(data=result, msg="导入成功")


@UiAutoAiOrchestrationRouter.post(
    "/workspace-drafts",
    summary="保存 AI 工作台草稿",
)
async def save_ui_ai_workspace_draft_controller(
    data: UiAutoAiSaveDraftSchema,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:create"])),
) -> JSONResponse:
    draft_id = await UiAutoAiWorkspaceDraftService.save_draft(
        auth=auth,
        project_id=data.project_id,
        draft_type=data.draft_type,
        title=data.title,
        content=data.content,
        source=data.source,
        session_id=data.session_id,
    )
    return SuccessResponse(data={"draft_id": draft_id}, msg="保存成功")


@UiAutoAiOrchestrationRouter.post(
    "/adopt-draft",
    summary="采纳草稿为用例",
)
async def adopt_ui_ai_draft_controller(
    data: UiAutoAiAdoptDraftSchema,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:create"])),
) -> JSONResponse:
    result = await UiAutoAiWorkspaceService.adopt_draft(
        auth=auth,
        draft_id=data.draft_id,
        name=data.name,
        mark_active=data.mark_active,
        suite_id=data.suite_id,
    )
    return SuccessResponse(data=result, msg="采纳成功")


@UiAutoAiOrchestrationRouter.get(
    "/failed-jobs",
    summary="失败执行任务列表",
)
async def list_ui_ai_failed_jobs_controller(
    search: UiAutoAiFailedJobsQueryParam = Depends(),
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiWorkspaceService.list_failed_jobs(
        auth=auth,
        project_id=search.project_id,
        keyword=search.keyword,
        limit=search.limit,
    )
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.get(
    "/failed-jobs/{job_id}/detail",
    summary="失败任务详情",
)
async def get_ui_ai_failed_job_detail_controller(
    job_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiWorkspaceService.get_failure_detail(auth=auth, job_id=job_id)
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.get(
    "/workspace-drafts",
    summary="AI 工作台草稿列表",
)
async def list_ui_ai_workspace_drafts_controller(
    search: UiAutoAiWorkspaceDraftQueryParam = Depends(),
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiWorkspaceDraftService.list_drafts(
        auth=auth,
        project_id=search.project_id,
        draft_type=search.draft_type,
        draft_status=search.draft_status,
        limit=search.limit,
    )
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.get(
    "/workspace-drafts/{draft_id}",
    summary="载入草稿详情",
)
async def get_ui_ai_workspace_draft_controller(
    draft_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiWorkspaceDraftService.get_draft_detail(auth=auth, draft_id=draft_id)
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.post(
    "/workspace-drafts/{draft_id}/dismiss",
    summary="忽略草稿",
)
async def dismiss_ui_ai_workspace_draft_controller(
    draft_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:update"])),
) -> JSONResponse:
    await UiAutoAiWorkspaceDraftService.dismiss_draft(auth=auth, draft_id=draft_id)
    return SuccessResponse(data=None, msg="已忽略")


@UiAutoAiOrchestrationRouter.get(
    "/playwright-artifacts",
    summary="Playwright / pytest 脚本列表",
)
async def list_ui_playwright_artifacts_controller(
    project_id: int,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiPlaywrightSpecService.list_artifacts(auth=auth, project_id=project_id)
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.get(
    "/playwright-artifacts/preview",
    summary="预览 Playwright 脚本",
)
async def preview_ui_playwright_artifact_controller(
    project_id: int,
    relative_path: str,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    result = await UiAutoAiPlaywrightSpecService.preview_file(
        auth=auth,
        project_id=project_id,
        relative_path=relative_path,
    )
    return SuccessResponse(data=result, msg="获取成功")


@UiAutoAiOrchestrationRouter.post(
    "/playwright-artifacts/run",
    summary="执行 Playwright / pytest 脚本",
)
async def run_ui_playwright_artifact_controller(
    data: UiAutoAiRunPlaywrightSpecSchema,
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:job:run"])),
) -> JSONResponse:
    result = await UiAutoAiWorkspaceService.run_playwright_spec(
        auth=auth,
        project_id=data.project_id,
        relative_path=data.relative_path,
        job_name=data.job_name,
        headed=data.headed,
    )
    return SuccessResponse(data=result, msg="执行完成")


@UiAutoAiOrchestrationRouter.get(
    "/step-catalog",
    summary="获取 UI 编排步骤组件目录",
    description="返回步骤分类、类型 ID、运行时归属与是否已在云端引擎实现",
)
async def get_ui_step_catalog_controller(
    auth: AuthSchema = Depends(AuthPermission(permissions=["ntesterc_uitest:case:query"])),
) -> JSONResponse:
    from ..engine.step_catalog import get_step_catalog

    return SuccessResponse(data={"categories": get_step_catalog()})
