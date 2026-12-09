# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class UiReportCreateSchema(BaseModel):
    """创建测试报告"""

    project_id: int = Field(..., description="项目ID")
    title: str = Field(..., description="报告标题")
    report_type: str = Field(default="job", description="报告类型")
    report_status: str = Field(default="draft", description="draft/passed/failed")
    job_id: int | None = Field(default=None, description="任务ID")
    status: str = Field(default="0", description="是否启用(0:启用 1:禁用)")
    description: str | None = Field(default=None, description="描述")

    @field_validator("title", check_fields=False)
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        return v or None


class UiReportUpdateSchema(UiReportCreateSchema):
    """更新测试报告"""


class UiReportOutSchema(UiReportCreateSchema, BaseSchema, UserBySchema):
    """测试报告输出"""

    model_config = ConfigDict(from_attributes=True)


class UiReportQueryParam:
    """测试报告查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        title: str | None = Query(None, description="报告标题"),
        report_type: str | None = Query(None, description="报告类型"),
        report_status: str | None = Query(None, description="draft/passed/failed"),
        job_id: int | None = Query(None, description="任务ID"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.title = (QueueEnum.like.value, title)
        self.report_type = (QueueEnum.eq.value, report_type)
        self.report_status = (QueueEnum.eq.value, report_status)
        if job_id is not None:
            self.job_id = (QueueEnum.eq.value, job_id)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class UiReportSummaryQueryParam:
    """测试报告统计查询参数"""

    def __init__(
        self,
        project_id: int = Query(..., description="项目ID"),
        report_status: str | None = Query(None, description="draft/passed/failed"),
        title: str | None = Query(None, description="标题关键词"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = project_id
        self.report_status = (report_status or "").strip() or None
        self.title = (title or "").strip() or None
        self.created_time_start = None
        self.created_time_end = None
        if created_time and len(created_time) == 2:
            self.created_time_start = created_time[0]
            self.created_time_end = created_time[1]
