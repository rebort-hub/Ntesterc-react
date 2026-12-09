# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppPerformanceCreateSchema(BaseModel):
    """创建性能会话"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="会话名称")
    platform: str = Field(default="android", description="平台")
    device_id: int | None = Field(default=None, description="设备ID")
    package_name: str | None = Field(default=None, description="包名")
    sample_seconds: int = Field(default=30, ge=5, le=600, description="采样间隔秒")
    session_status: str = Field(default="draft", description="draft/running/done")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class AppPerformanceUpdateSchema(AppPerformanceCreateSchema):
    """更新性能会话"""


class AppPerformanceOutSchema(AppPerformanceCreateSchema, BaseSchema, UserBySchema):
    """性能会话输出"""

    metrics_json: str | None = Field(default=None, description="指标JSON")
    started_at: datetime | None = Field(default=None, description="开始时间")
    finished_at: datetime | None = Field(default=None, description="结束时间")

    model_config = ConfigDict(from_attributes=True)


class AppPerformanceQueryParam:
    """性能会话查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="会话名称"),
        platform: str | None = Query(None, description="平台"),
        device_id: int | None = Query(None, description="设备ID"),
        session_status: str | None = Query(None, description="状态"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.platform = (QueueEnum.eq.value, platform)
        self.device_id = (QueueEnum.eq.value, device_id)
        self.session_status = (QueueEnum.eq.value, session_status)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
