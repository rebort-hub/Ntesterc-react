# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppNetworkCaptureCreateSchema(BaseModel):
    """创建抓包会话"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="会话名称")
    platform: str = Field(default="android", description="平台")
    device_id: int | None = Field(default=None, description="设备ID")
    package_name: str | None = Field(default=None, description="包名")
    filter_host: str | None = Field(default=None, description="Host过滤")
    capture_status: str = Field(default="draft", description="draft/running/done")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class AppNetworkCaptureUpdateSchema(AppNetworkCaptureCreateSchema):
    """更新抓包会话"""


class AppNetworkCaptureOutSchema(AppNetworkCaptureCreateSchema, BaseSchema, UserBySchema):
    """抓包会话输出"""

    summary_json: str | None = Field(default=None, description="摘要JSON")
    request_count: int = Field(default=0, description="命中数")
    started_at: datetime | None = Field(default=None, description="开始时间")
    finished_at: datetime | None = Field(default=None, description="结束时间")

    model_config = ConfigDict(from_attributes=True)


class AppNetworkCaptureQueryParam:
    """抓包会话查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="会话名称"),
        platform: str | None = Query(None, description="平台"),
        device_id: int | None = Query(None, description="设备ID"),
        capture_status: str | None = Query(None, description="状态"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.platform = (QueueEnum.eq.value, platform)
        self.device_id = (QueueEnum.eq.value, device_id)
        self.capture_status = (QueueEnum.eq.value, capture_status)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
