# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoExternalServiceCreateSchema(BaseModel):
    """创建外部服务"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=256, description="服务名称")
    code: str | None = Field(default=None, max_length=64, description="服务编码")
    service_type: str = Field(default="http", max_length=32, description="服务类型")
    enabled: bool = Field(default=True, description="是否启用")
    service_config: dict[str, Any] | None = Field(default=None, description="服务配置JSON")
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


class ApiAutoExternalServiceUpdateSchema(ApiAutoExternalServiceCreateSchema):
    """更新外部服务"""


class ApiAutoExternalServiceOutSchema(ApiAutoExternalServiceCreateSchema, BaseSchema, UserBySchema):
    """外部服务输出"""

    code: str = Field(..., max_length=64, description="服务编码")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoExternalServiceQueryParam:
    """外部服务查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="服务名称"),
        service_type: str | None = Query(None, description="服务类型"),
        enabled: bool | None = Query(None, description="是否启用"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.service_type = (QueueEnum.eq.value, service_type)
        if enabled is not None:
            self.enabled = (QueueEnum.eq.value, enabled)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
