# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppLaunchTimeCreateSchema(BaseModel):
    """创建启动耗时记录"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="记录名称")
    platform: str = Field(default="android", description="平台")
    package_name: str = Field(..., max_length=256, description="包名/bundleId")
    cold_start_ms: int | None = Field(default=None, description="冷启动耗时ms")
    warm_start_ms: int | None = Field(default=None, description="热启动耗时ms")
    status: str = Field(default="0", description="是否启用(0:启用 1:禁用)")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "title", "code", check_fields=False)
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        return v or None


class AppLaunchTimeUpdateSchema(AppLaunchTimeCreateSchema):
    """更新启动耗时记录"""


class AppLaunchTimeOutSchema(AppLaunchTimeCreateSchema, BaseSchema, UserBySchema):
    """启动耗时记录输出"""

    model_config = ConfigDict(from_attributes=True)


class AppLaunchTimeQueryParam:
    """启动耗时记录查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="记录名称"),
        platform: str | None = Query(None, description="平台"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.platform = (QueueEnum.eq.value, platform)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
