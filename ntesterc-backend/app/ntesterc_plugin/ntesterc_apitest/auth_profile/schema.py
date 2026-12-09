# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoAuthProfileCreateSchema(BaseModel):
    """创建鉴权配置"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=128, description="配置名称")
    code: str | None = Field(default=None, max_length=64, description="配置编码")
    auth_type: str = Field(default="none", max_length=32, description="鉴权类型")
    config: dict[str, Any] | None = Field(default=None, description="鉴权参数")
    remark: str | None = Field(default=None, description="备注")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v

    @field_validator("code")
    @classmethod
    def _strip_code(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = v.strip()
        return v or None


class ApiAutoAuthProfileUpdateSchema(ApiAutoAuthProfileCreateSchema):
    """更新鉴权配置"""


class ApiAutoAuthProfileOutSchema(ApiAutoAuthProfileCreateSchema, BaseSchema, UserBySchema):
    """鉴权配置输出"""

    code: str = Field(..., max_length=64, description="配置编码")

    model_config = ConfigDict(from_attributes=True)


class ApiAutoAuthProfileQueryParam:
    """鉴权配置查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="配置名称"),
        code: str | None = Query(None, description="配置编码"),
        auth_type: str | None = Query(None, description="鉴权类型"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.auth_type = (QueueEnum.eq.value, auth_type)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
