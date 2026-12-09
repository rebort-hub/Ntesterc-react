# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, Field


class UiAutoAiOrchestrationBootstrapOutSchema(BaseModel):
    """UI AI 编排启动配置"""

    supervisor_agent_name: str = Field(description="主编排智能体名称")
    supervisor_agent_id: int | None = Field(default=None, description="主编排智能体ID")
    supervisor_prompt: str = Field(description="主编排提示词")
    supervisor_tools: list[str] = Field(default_factory=list, description="主编排工具列表")
    welcome: str = Field(description="欢迎语")
    quick_prompts: list[dict[str, str]] = Field(default_factory=list, description="快捷提示")
    subagents: list[dict[str, Any]] = Field(default_factory=list, description="子智能体列表")
    project_context: dict[str, Any] | None = Field(default=None, description="项目上下文")
    external_tools: list[str] = Field(default_factory=list, description="绑定的平台 MCP 名称")
    mcp_status: dict[str, Any] | None = Field(default=None, description="MCP 服务状态")
    prompt_templates: dict[str, Any] | None = Field(default=None, description="约束提示词模板目录")


class UiAutoAiRenderTemplateSchema(BaseModel):
    template_id: str = Field(..., description="模板 ID")
    variables: dict[str, Any] = Field(default_factory=dict, description="模板变量")


class UiAutoAiAdoptDraftSchema(BaseModel):
    draft_id: int = Field(..., description="草稿ID")
    name: str | None = Field(default=None, description="用例名称覆盖")
    mark_active: bool = Field(default=False, description="采纳后标记为 active")
    suite_id: int | None = Field(default=None, description="用例集ID")


class UiAutoAiSaveDraftSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    draft_type: str = Field(..., description="plan | spec | flow")
    title: str = Field(..., description="标题")
    content: dict[str, Any] = Field(default_factory=dict, description="草稿内容")
    session_id: int | None = Field(default=None, description="AI 会话ID")
    source: str = Field(default="orchestration", description="orchestration | panel")


class UiAutoAiFailedJobsQueryParam:
    def __init__(
        self,
        project_id: int = Query(..., description="项目ID"),
        keyword: str | None = Query(None, description="关键字"),
        limit: int = Query(50, ge=1, le=200),
    ) -> None:
        self.project_id = project_id
        self.keyword = keyword or ""
        self.limit = limit


class UiAutoAiWorkspaceDraftQueryParam:
    def __init__(
        self,
        project_id: int = Query(..., description="项目ID"),
        draft_type: str | None = Query(None, description="plan | spec | flow"),
        draft_status: str = Query("pending", description="pending | adopted | dismissed"),
        limit: int = Query(20, ge=1, le=100),
    ) -> None:
        self.project_id = project_id
        self.draft_type = draft_type
        self.draft_status = draft_status
        self.limit = limit


class UiAutoAiOrchestrationBootstrapQueryParam:
    """UI AI 编排启动查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="UI 自动化项目ID"),
    ) -> None:
        self.project_id = project_id


class UiAutoAiImportElementsSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    page_name: str = Field(default="AI 探索页面", description="页面目录名称")
    elements: list[dict[str, Any]] = Field(default_factory=list, description="元素列表")
    skip_duplicates: bool = Field(default=True, description="跳过重复定位器")


class UiAutoAiRunPlaywrightSpecSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    relative_path: str = Field(..., description="测试目录内相对路径")
    job_name: str = Field(default="", description="任务名称")
    headed: bool = Field(default=False, description="是否 headed 模式")
