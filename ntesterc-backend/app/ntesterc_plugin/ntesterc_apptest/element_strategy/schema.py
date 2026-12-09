# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppElementStrategyCreateSchema(BaseModel):
    """创建元素策略"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="策略名称")
    code: str = Field(..., description="策略编码")
    platform: str = Field(default="android", description="平台")
    page_name: str | None = Field(default=None, description="页面名")
    locator_type: str = Field(default="xpath", description="定位类型")
    locator_value: str | None = Field(default=None, description="定位表达式")
    timeout_ms: int = Field(default=5000, ge=100, le=120000, description="超时毫秒")
    strategy_status: str = Field(default="active", description="active/disabled")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class AppElementStrategyUpdateSchema(AppElementStrategyCreateSchema):
    """更新元素策略"""


class AppElementStrategyOutSchema(AppElementStrategyCreateSchema, BaseSchema, UserBySchema):
    """元素策略输出"""

    model_config = ConfigDict(from_attributes=True)


class AppElementStrategyQueryParam:
    """元素策略查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="策略名称"),
        code: str | None = Query(None, description="策略编码"),
        platform: str | None = Query(None, description="平台"),
        locator_type: str | None = Query(None, description="定位类型"),
        strategy_status: str | None = Query(None, description="策略状态"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.platform = (QueueEnum.eq.value, platform)
        self.locator_type = (QueueEnum.eq.value, locator_type)
        self.strategy_status = (QueueEnum.eq.value, strategy_status)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
