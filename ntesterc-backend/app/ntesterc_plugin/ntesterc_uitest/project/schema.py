# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class UiProjectCreateSchema(BaseModel):
    """创建UI项目"""

    name: str = Field(..., description="项目名称")
    code: str = Field(..., description="项目编码")
    base_url: str | None = Field(default=None, max_length=1024, description="基础URL")
    local_path: str | None = Field(default=None, max_length=1024, description="本地项目路径")
    owner_id: int | None = Field(default=None, description="负责人ID")
    sort_order: int | None = Field(default=None, description="排序")
    status: str = Field(default="0", description="是否启用(0:启用 1:禁用)")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "title", "code", "base_url", "local_path", check_fields=False)
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        return v or None


class UiProjectUpdateSchema(UiProjectCreateSchema):
    """更新UI项目"""


class UiProjectOutSchema(UiProjectCreateSchema, BaseSchema, UserBySchema):
    """UI项目输出"""

    model_config = ConfigDict(from_attributes=True)


class UiProjectQueryParam:
    """UI项目查询参数"""

    def __init__(
        self,
        name: str | None = Query(None, description="项目名称"),
        code: str | None = Query(None, description="项目编码"),
        owner_id: int | None = Query(None, description="负责人ID"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
