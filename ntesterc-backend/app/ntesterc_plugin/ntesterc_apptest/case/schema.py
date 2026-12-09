# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppCaseCreateSchema(BaseModel):
    """创建APP用例"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="用例名称")
    code: str = Field(..., description="用例编码")
    platform: str = Field(default="android", description="平台 android/ios/harmonyos")
    case_status: str = Field(default="draft", description="draft/active/archived")
    package_name: str | None = Field(default=None, max_length=256, description="包名/bundleId")
    steps_json: str | None = Field(default=None, description="步骤JSON数组")
    suite_id: int | None = Field(default=None, description="用例集ID")
    flow_data: str | None = Field(default=None, description="编排流程JSON")
    status: str = Field(default="0", description="是否启用(0:启用 1:禁用)")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "title", "code", check_fields=False)
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        return v or None


class AppCaseUpdateSchema(AppCaseCreateSchema):
    """更新APP用例"""


class AppCaseFlowUpdateSchema(BaseModel):
    """更新APP用例编排数据"""

    flow_data: str = Field(..., description="编排流程JSON")
    case_status: str | None = Field(default=None, description="发布状态 draft/active")


class AppCaseOutSchema(AppCaseCreateSchema, BaseSchema, UserBySchema):
    """APP用例输出"""

    model_config = ConfigDict(from_attributes=True)


class AppCaseQueryParam:
    """APP用例查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="用例名称"),
        code: str | None = Query(None, description="用例编码"),
        platform: str | None = Query(None, description="平台 android/ios/harmonyos"),
        case_status: str | None = Query(None, description="draft/active/archived"),
        suite_id: int | None = Query(None, description="用例集ID"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.platform = (QueueEnum.eq.value, platform)
        self.case_status = (QueueEnum.eq.value, case_status)
        self.suite_id = (QueueEnum.eq.value, suite_id)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
