# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema


class ApiAutoRunReportOutSchema(BaseSchema, UserBySchema):
    project_id: int
    report_type: str
    source_id: int | None = None
    execution_id: int | None = None
    title: str
    summary: str | None = None
    html_content: str | None = None
    report_status: str
    model_config = ConfigDict(from_attributes=True)


class ApiAutoRunReportCompareSchema(BaseModel):
    left_execution_id: int = Field(..., description="左侧执行ID")
    right_execution_id: int = Field(..., description="右侧执行ID")


class ApiAutoRunReportQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        report_type: str | None = Query(None, description="报告类型"),
        source_id: int | None = Query(None, description="来源ID"),
        execution_id: int | None = Query(None, description="执行ID"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.report_type = (QueueEnum.eq.value, report_type)
        self.source_id = (QueueEnum.eq.value, source_id)
        self.execution_id = (QueueEnum.eq.value, execution_id)
