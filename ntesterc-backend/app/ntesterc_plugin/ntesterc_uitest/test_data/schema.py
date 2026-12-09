# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, Field

from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema


class UiTestDataDatasetCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="数据集名称")
    description: str | None = Field(default=None, description="描述")
    fields_schema: list[dict[str, Any]] = Field(default_factory=list, description="字段定义")
    records: list[dict[str, Any]] = Field(default_factory=list, description="数据行")


class UiTestDataDatasetUpdateSchema(UiTestDataDatasetCreateSchema):
    ...


class UiTestDataDatasetOutSchema(UiTestDataDatasetCreateSchema, BaseSchema, UserBySchema):
    record_count: int = 0


class UiTestDataParamCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., description="参数名")
    param_type: str = Field(default="string", description="参数类型")
    default_value: str | None = Field(default=None, description="默认值")
    description: str | None = Field(default=None, description="描述")
    source: str = Field(default="custom", description="来源")


class UiTestDataParamUpdateSchema(UiTestDataParamCreateSchema):
    ...


class UiTestDataParamOutSchema(UiTestDataParamCreateSchema, BaseSchema, UserBySchema):
    ...


class UiTestDataDatasetQueryParam:
    def __init__(
        self,
        project_id: int = Query(..., description="项目ID"),
        keyword: str | None = Query(None, description="关键字"),
    ) -> None:
        self.project_id = project_id
        self.keyword = keyword or ""


class UiTestDataParamQueryParam:
    def __init__(
        self,
        project_id: int = Query(..., description="项目ID"),
        keyword: str | None = Query(None, description="关键字"),
    ) -> None:
        self.project_id = project_id
        self.keyword = keyword or ""
