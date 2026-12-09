# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppCaseSuiteCreateSchema(BaseModel):
    """创建APP用例集"""

    project_id: int = Field(..., description="项目ID")
    parent_id: int | None = Field(default=None, description="父用例集ID")
    name: str = Field(..., description="用例集名称")
    sort_order: int = Field(default=0, description="排序")
    status: str = Field(default="0", description="是否启用(0:启用 1:禁用)")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", check_fields=False)
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("用例集名称不能为空")
        return v


class AppCaseSuiteUpdateSchema(AppCaseSuiteCreateSchema):
    """更新APP用例集"""


class AppCaseSuiteOutSchema(AppCaseSuiteCreateSchema, BaseSchema, UserBySchema):
    """APP用例集输出"""

    model_config = ConfigDict(from_attributes=True)
    case_count: int = Field(default=0, description="关联用例数")


class AppCaseSuiteTreeNodeSchema(BaseModel):
    """APP用例集树节点"""

    id: int
    project_id: int
    parent_id: int | None = None
    name: str
    sort_order: int = 0
    case_count: int = 0
    children: list["AppCaseSuiteTreeNodeSchema"] = Field(default_factory=list)


class AppCaseSuiteQueryParam:
    """APP用例集查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        parent_id: int | None = Query(None, description="父用例集ID"),
        name: str | None = Query(None, description="用例集名称"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.parent_id = (QueueEnum.eq.value, parent_id)
        self.name = (QueueEnum.like.value, name)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
