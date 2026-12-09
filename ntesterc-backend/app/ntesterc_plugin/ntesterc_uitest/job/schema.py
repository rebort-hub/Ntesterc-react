# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema, unwrap_query_default
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class UiJobCreateSchema(BaseModel):
    """创建执行任务"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="任务名称")
    job_status: str = Field(default="pending", description="pending/running/passed/failed")
    case_id: int | None = Field(default=None, description="用例ID")
    agent_id: int | None = Field(default=None, description="AgentID")
    result_summary: str | None = Field(default=None, description="结果摘要JSON")
    status: str = Field(default="0", description="是否启用(0:启用 1:禁用)")
    description: str | None = Field(default=None, description="描述")
    is_recycled: bool = Field(default=False, description="是否在回收站")

    @field_validator("name", check_fields=False)
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        return v or None


class UiJobUpdateSchema(UiJobCreateSchema):
    """更新执行任务"""


class UiJobOutSchema(UiJobCreateSchema, BaseSchema, UserBySchema):
    """执行任务输出"""

    model_config = ConfigDict(from_attributes=True)


class UiJobListOutSchema(UiJobOutSchema):
    """执行任务列表输出（含进度摘要）"""

    progress_percent: float | None = Field(default=None, description="执行进度百分比")
    step_count: int | None = Field(default=None, description="计划步骤数")
    done_steps: int | None = Field(default=None, description="已完成步骤数")


class UiJobRunSchema(BaseModel):
    """派发/执行选项（对齐 N-Tester CaseExecuteDialog）。"""

    target: str = Field(default="cloud", description="cloud=平台托管 local=执行节点 remote=远程浏览器(CDP)")
    browsers: list[int] = Field(default_factory=lambda: [1], description="浏览器类型 1Chrome 2Firefox 3Edge 4WebKit")
    browser_run_mode: int = Field(default=2, description="1=有头 2=无头")
    browser_instance_ids: list[int] | None = Field(default=None, description="执行节点 ID 列表")
    browser_remote_ids: list[int] | None = Field(default=None, description="远程浏览器 ID 列表（CDP）")
    agent_id: int | None = Field(default=None, description="兼容旧版：单个 Agent ID")
    width: int | None = Field(default=1920, description="视口宽度")
    height: int | None = Field(default=1080, description="视口高度")


class UiJobExecuteSchema(BaseModel):
    """创建并执行（一键执行用例）。"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="任务名称")
    case_ids: list[int] = Field(..., min_length=1, description="用例ID列表")
    target: str = Field(default="cloud", description="cloud/local/remote")
    browsers: list[int] = Field(default_factory=lambda: [1], description="浏览器类型")
    browser_run_mode: int = Field(default=2, description="1=有头 2=无头")
    browser_instance_ids: list[int] | None = Field(default=None, description="执行节点 ID")
    browser_remote_ids: list[int] | None = Field(default=None, description="远程浏览器 ID")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", check_fields=False)
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("任务名称不能为空")
        return v


class UiJobQueryParam:
    """执行任务查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="任务名称"),
        job_status: str | None = Query(None, description="pending/running/passed/failed"),
        case_id: int | None = Query(None, description="用例ID"),
        agent_id: int | None = Query(None, description="AgentID"),
        status: str | None = Query(None, description="是否启用"),
        is_recycled: bool | None = Query(False, description="是否在回收站"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        project_id = unwrap_query_default(project_id)
        name = unwrap_query_default(name)
        job_status = unwrap_query_default(job_status)
        case_id = unwrap_query_default(case_id)
        agent_id = unwrap_query_default(agent_id)
        status = unwrap_query_default(status)
        is_recycled = unwrap_query_default(is_recycled)
        created_time = unwrap_query_default(created_time)
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.job_status = (QueueEnum.eq.value, job_status)
        if case_id is not None:
            self.case_id = (QueueEnum.eq.value, case_id)
        if agent_id is not None:
            self.agent_id = (QueueEnum.eq.value, agent_id)
        if status:
            self.status = (QueueEnum.eq.value, status)
        self.is_recycled = (QueueEnum.eq.value, bool(is_recycled))
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
