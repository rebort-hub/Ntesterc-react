# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoEncDebugCreateSchema(BaseModel):
    """创建加密调通接口"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=256, description="接口名称")
    code: str | None = Field(default=None, max_length=64, description="接口编码")
    module_key: str = Field(default="other", max_length=64, description="模块Key")
    enc_status: str = Field(default="pending", max_length=32, description="调通状态")
    interface_config: dict[str, Any] | None = Field(default=None, description="接口配置JSON")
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


class ApiAutoEncDebugUpdateSchema(ApiAutoEncDebugCreateSchema):
    """更新加密调通接口"""


class ApiAutoEncDebugOutSchema(ApiAutoEncDebugCreateSchema, BaseSchema, UserBySchema):
    """加密调通接口输出"""

    code: str = Field(..., max_length=64, description="接口编码")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoEncDebugQueryParam:
    """加密调通查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="接口名称"),
        module_key: str | None = Query(None, description="模块Key"),
        enc_status: str | None = Query(None, description="调通状态"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.module_key = (QueueEnum.eq.value, module_key)
        self.enc_status = (QueueEnum.eq.value, enc_status)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
