# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoProjectCreateSchema(BaseModel):
    """创建接口自动化项目"""

    name: str = Field(..., max_length=128, description="项目名称")
    code: str = Field(..., max_length=64, description="项目编码")
    owner_id: int | None = Field(default=None, description="负责人ID")
    sort_order: int = Field(default=0, ge=0, description="排序")
    status: str = Field(default="0", description="是否启用(0:启用 1:禁用)")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ApiAutoProjectUpdateSchema(ApiAutoProjectCreateSchema):
    """更新接口自动化项目"""


class ApiAutoProjectOutSchema(ApiAutoProjectCreateSchema, BaseSchema, UserBySchema):
    """接口自动化项目输出"""

    model_config = ConfigDict(from_attributes=True)


class ApiAutoProjectQueryParam:
    """接口自动化项目查询参数"""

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
        self.owner_id = (QueueEnum.eq.value, owner_id)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class ApiAutoGlobalBundleUpdateSchema(BaseModel):
    """更新项目全局参数"""

    variables: list | dict | None = Field(default=None, description="全局变量")
    texts: list | dict | None = Field(default=None, description="组合文本")
    settings: dict[str, Any] | None = Field(default=None, description="扩展设置(invoke_token等)")


class ApiAutoGlobalBundleOutSchema(ApiAutoGlobalBundleUpdateSchema, BaseSchema, UserBySchema):
    """项目全局参数输出"""

    project_id: int = Field(..., description="项目ID")
    model_config = ConfigDict(from_attributes=True)
