# @author: ntesterc

from datetime import datetime
from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoPortalCoverageCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=256, description="报告名称")
    portal_url: str = Field(..., max_length=512, description="Portal 地址")
    portal_type: str = Field(default="jacoco", max_length=32, description="jacoco/sonar/custom")
    coverage_config: dict[str, Any] | None = Field(default=None, description="同步配置")
    summary: dict[str, Any] | None = Field(default=None, description="覆盖率摘要")
    remark: str | None = Field(default=None, description="备注")

    @field_validator("name", "portal_url")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ApiAutoPortalCoverageUpdateSchema(ApiAutoPortalCoverageCreateSchema):
    pass


class ApiAutoPortalCoverageOutSchema(ApiAutoPortalCoverageCreateSchema, BaseSchema, UserBySchema):
    last_sync_at: datetime | None = Field(default=None, description="最近同步")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoPortalCoverageQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        portal_type: str | None = Query(None, description="Portal 类型"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.portal_type = (QueueEnum.eq.value, portal_type)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
