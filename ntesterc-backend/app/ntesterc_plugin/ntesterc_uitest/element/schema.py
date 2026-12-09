# -*- coding: utf-8 -*-
# @author: ntesterc

import json

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class UiElementPageCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    parent_id: int | None = Field(default=None, description="父页面ID")
    name: str = Field(..., description="页面名称")
    sort_order: int = Field(default=0, description="排序")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("页面名称不能为空")
        return v


class UiElementPageUpdateSchema(UiElementPageCreateSchema):
    pass


class UiElementPageOutSchema(UiElementPageCreateSchema, BaseSchema, UserBySchema):
    model_config = ConfigDict(from_attributes=True)
    element_count: int = Field(default=0, description="元素数量")


class UiElementPageTreeNodeSchema(BaseModel):
    id: int
    project_id: int
    parent_id: int | None = None
    name: str
    sort_order: int = 0
    element_count: int = 0
    children: list["UiElementPageTreeNodeSchema"] = Field(default_factory=list)


class UiElementCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    page_id: int | None = Field(default=None, description="所属页面ID")
    name: str = Field(..., description="元素名称")
    page_name: str | None = Field(default=None, description="所属页面名称")
    locator_strategy: str = Field(default="css", description="定位策略")
    locator_value: str | None = Field(default=None, description="定位值")
    element_type: str = Field(default="input", description="元素类型")
    element_status: str = Field(default="enabled", description="enabled/disabled")
    tags_json: str | None = Field(default=None, description="标签JSON")
    is_recycled: bool = Field(default=False, description="是否在回收站")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("元素名称不能为空")
        return v

    @field_validator("tags_json")
    @classmethod
    def _validate_tags_json(cls, v: str | None) -> str | None:
        if v is None or v == "":
            return v
        json.loads(v)
        return v


class UiElementUpdateSchema(UiElementCreateSchema):
    pass


class UiElementOutSchema(UiElementCreateSchema, BaseSchema, UserBySchema):
    model_config = ConfigDict(from_attributes=True)


class UiElementQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        page_id: int | None = Query(None, description="所属页面ID"),
        name: str | None = Query(None, description="元素名称"),
        locator_strategy: str | None = Query(None, description="定位策略"),
        element_type: str | None = Query(None, description="元素类型"),
        element_status: str | None = Query(None, description="enabled/disabled"),
        is_recycled: bool | None = Query(False, description="是否在回收站"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.page_id = (QueueEnum.eq.value, page_id)
        self.name = (QueueEnum.like.value, name)
        self.locator_strategy = (QueueEnum.eq.value, locator_strategy)
        self.element_type = (QueueEnum.eq.value, element_type)
        self.element_status = (QueueEnum.eq.value, element_status)
        self.is_recycled = (QueueEnum.eq.value, is_recycled)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
