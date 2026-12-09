# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema, unwrap_query_default
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppReportCreateSchema(BaseModel):
    """创建测试报告"""

    project_id: int = Field(..., description="项目ID")
    title: str = Field(..., description="报告标题")
    report_type: str = Field(default="execution", description="报告类型")
    report_status: str = Field(default="draft", description="draft/passed/failed")
    execution_id: int | None = Field(default=None, description="关联执行ID")
    monkey_task_id: int | None = Field(default=None, description="Monkey任务ID")
    case_id: int | None = Field(default=None, description="用例ID")
    summary_json: str | None = Field(default=None, description="摘要JSON")
    html_content: str | None = Field(default=None, description="HTML内容")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("title")
    @classmethod
    def _strip_title(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class AppReportUpdateSchema(AppReportCreateSchema):
    """更新测试报告"""


class AppReportOutSchema(AppReportCreateSchema, BaseSchema, UserBySchema):
    """测试报告输出"""

    model_config = ConfigDict(from_attributes=True)


class AppReportQueryParam:
    """测试报告查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        title: str | None = Query(None, description="报告标题"),
        report_type: str | None = Query(None, description="报告类型"),
        report_status: str | None = Query(None, description="报告状态"),
        execution_id: int | None = Query(None, description="执行ID"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间"),
    ) -> None:
        project_id = unwrap_query_default(project_id)
        title = unwrap_query_default(title)
        report_type = unwrap_query_default(report_type)
        report_status = unwrap_query_default(report_status)
        execution_id = unwrap_query_default(execution_id)
        status = unwrap_query_default(status)
        created_time = unwrap_query_default(created_time)
        self.project_id = (QueueEnum.eq.value, project_id)
        self.title = (QueueEnum.like.value, title)
        self.report_type = (QueueEnum.eq.value, report_type)
        self.report_status = (QueueEnum.eq.value, report_status)
        self.execution_id = (QueueEnum.eq.value, execution_id)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class AppReportGenerateSchema(BaseModel):
    """从执行记录生成报告"""

    project_id: int = Field(..., description="项目ID")
    execution_id: int = Field(..., description="执行记录ID")
    title: str | None = Field(default=None, description="报告标题")


class AppReportDashboardOutSchema(BaseModel):
    """测试报告概览统计"""

    total_executions: int = 0
    passed_executions: int = 0
    failed_executions: int = 0
    running_executions: int = 0
    pass_rate: float = 0.0
    total_reports: int = 0
    by_platform: dict[str, int] = Field(default_factory=dict)
    recent_executions: list[dict] = Field(default_factory=list)
