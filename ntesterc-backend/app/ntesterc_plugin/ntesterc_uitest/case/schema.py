# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class UiCaseCreateSchema(BaseModel):
    """创建UI用例"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="用例名称")
    code: str = Field(..., description="用例编码")
    browser_type: str = Field(default="chromium", description="浏览器类型")
    case_status: str = Field(default="draft", description="draft/active/archived")
    base_url: str | None = Field(default=None, description="基础URL")
    steps_json: str | None = Field(default=None, description="步骤JSON")
    suite_id: int | None = Field(default=None, description="用例集ID")
    priority: str = Field(default="P2", description="优先级 P0/P1/P2")
    case_type: str = Field(default="ui", description="用例类型")
    flow_data: str | None = Field(default=None, description="编排流程JSON")
    tags_json: str | None = Field(default=None, description="标签JSON")
    is_recycled: bool = Field(default=False, description="是否在回收站")
    status: str = Field(default="0", description="是否启用(0:启用 1:禁用)")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "code", check_fields=False)
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        return v or None


class UiCaseUpdateSchema(UiCaseCreateSchema):
    """更新UI用例"""


class UiCaseFlowUpdateSchema(BaseModel):
    """更新用例编排数据"""

    flow_data: str = Field(..., description="编排流程JSON")
    case_status: str | None = Field(default=None, description="发布状态 draft/active")


class UiCaseOutSchema(UiCaseCreateSchema, BaseSchema, UserBySchema):
    """UI用例输出"""

    model_config = ConfigDict(from_attributes=True)


class UiCaseQueryParam:
    """UI用例查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="用例名称"),
        code: str | None = Query(None, description="用例编码"),
        browser_type: str | None = Query(None, description="浏览器类型"),
        case_status: str | None = Query(None, description="draft/active/archived"),
        suite_id: int | None = Query(None, description="用例集ID"),
        priority: str | None = Query(None, description="优先级"),
        is_recycled: bool | None = Query(False, description="是否在回收站"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.browser_type = (QueueEnum.eq.value, browser_type)
        self.case_status = (QueueEnum.eq.value, case_status)
        self.suite_id = (QueueEnum.eq.value, suite_id)
        self.priority = (QueueEnum.eq.value, priority)
        self.is_recycled = (QueueEnum.eq.value, is_recycled)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
