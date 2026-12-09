# @author: ntesterc

from typing import Any, Literal

from fastapi import Query
from pydantic import BaseModel, Field


class ApiAutoAiOrchestrationBootstrapOutSchema(BaseModel):
    """AI 编排启动配置"""

    supervisor_agent_name: str = Field(description="主编排智能体名称")
    supervisor_agent_id: int | None = Field(default=None, description="主编排智能体ID")
    supervisor_prompt: str = Field(description="主编排提示词")
    supervisor_tools: list[str] = Field(default_factory=list, description="主编排工具列表")
    welcome: str = Field(description="欢迎语")
    quick_prompts: list[dict[str, str]] = Field(default_factory=list, description="快捷提示")
    subagents: list[dict[str, Any]] = Field(default_factory=list, description="子智能体列表")
    project_context: dict[str, Any] | None = Field(default=None, description="项目上下文")


class ApiAutoAiOrchestrationBootstrapQueryParam:
    """AI 编排启动查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="接口自动化项目ID"),
    ) -> None:
        self.project_id = project_id


class ApiAutoAiGenerateCasesSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    gen_method: Literal["doc", "info", "existing"] = Field(default="doc", description="生成方式")
    request_id: int | None = Field(default=None, description="接口ID")
    spec_path: str | None = Field(default=None, description="OpenAPI 地址覆盖")
    include_security: bool = Field(default=True)
    include_perf: bool = Field(default=False)
    include_biz: bool = Field(default=True)
    case_count: int = Field(default=50, ge=1, le=200)


class ApiAutoAiGenerateAssertionsSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    request_id: int | None = Field(default=None)
    response_json: str = Field(..., description="响应 JSON")
    assert_types: list[str] = Field(default_factory=lambda: ["body"])
    strategy: str = Field(default="smart")
    biz_rules: str = Field(default="")


class ApiAutoAiAdoptCaseItemSchema(BaseModel):
    id: str | None = None
    name: str
    method: str = "GET"
    path: str = "/"
    priority: str = "P2"
    assertion: str | None = None
    expectedStatus: int | None = None
    headers: dict[str, Any] | None = None
    body: dict[str, Any] | None = None
    request_id: int | None = None
    source: dict[str, Any] | None = None


class ApiAutoAiAdoptCasesSchema(BaseModel):
    project_id: int
    target_type: Literal["test_case", "collection"]
    folder_id: int | None = None
    collection_id: int | None = None
    mark_active: bool = Field(default=False, description="采纳后标记为 active")
    cases: list[ApiAutoAiAdoptCaseItemSchema]
    draft_id: int | None = Field(default=None, description="关联草稿ID，采纳后标记为已采纳")


class ApiAutoAiAdoptPytestSchema(BaseModel):
    project_id: int
    relative_path: str = Field(..., description="项目测试目录下的相对路径，如 test_api.py 或 reports/xxx.html")
    folder_id: int | None = None
    name: str | None = None
    mark_active: bool = Field(default=False)


class ApiAutoAiWorkspaceDraftQueryParam:
    def __init__(
        self,
        project_id: int = Query(..., description="项目ID"),
        draft_type: str | None = Query(None, description="cases | pytest"),
        source: str | None = Query(None, description="orchestration | panel"),
        draft_status: str = Query("pending", description="pending | adopted | dismissed"),
        limit: int = Query(20, ge=1, le=100),
    ) -> None:
        self.project_id = project_id
        self.draft_type = draft_type
        self.source = source
        self.draft_status = draft_status
        self.limit = limit


class ApiAutoAiApplyAssertionItemSchema(BaseModel):
    id: str | None = None
    expression: str = Field(default="")
    assertType: str = Field(default="")
    expected: str | int | float | bool | None = None
    description: str = Field(default="")
    level: str | None = None


class ApiAutoAiApplyAssertionsSchema(BaseModel):
    project_id: int
    request_id: int
    assertions: list[ApiAutoAiApplyAssertionItemSchema]
    replace: bool = Field(default=False, description="是否替换已有断言")
    sync_linked_cases: bool = Field(default=True, description="同步更新关联用例 case_config")


class ApiAutoAiFailedCasesQueryParam:
    def __init__(
        self,
        project_id: int = Query(..., description="项目ID"),
        keyword: str | None = Query(None, description="关键字"),
        limit: int = Query(50, ge=1, le=200),
    ) -> None:
        self.project_id = project_id
        self.keyword = keyword or ""
        self.limit = limit


class ApiAutoAiGenerateRepairPatchSchema(BaseModel):
    run_log_id: int = Field(..., description="失败执行记录ID")
    repair_all: bool = Field(default=False, description="是否修复所有关联用例（预留）")


class ApiAutoAiApplyRepairPatchSchema(BaseModel):
    run_log_id: int = Field(..., description="失败执行记录ID")
    patch_after: str = Field(..., description="修复后脚本/断言内容")
    apply_scope: Literal["single", "all"] = Field(default="single", description="应用范围")
    commit_msg: str = Field(default="", description="提交说明")
