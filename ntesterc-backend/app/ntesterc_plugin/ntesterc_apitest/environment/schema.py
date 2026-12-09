# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoEnvironmentCreateSchema(BaseModel):
    """创建运行环境"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=128, description="环境名称")
    code: str = Field(..., max_length=64, description="环境编码")
    base_url: str = Field(default="", max_length=512, description="基础请求地址")
    verify_ssl: bool = Field(default=True, description="是否校验SSL证书")
    variables: list[dict[str, Any]] | dict[str, Any] | None = Field(
        default=None, description="环境变量"
    )
    env_group: str = Field(default="test", description="环境分组: test/staging/prod")
    is_current: bool = Field(default=False, description="是否当前环境")
    sort_order: int = Field(default=0, ge=0, description="排序")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ApiAutoEnvironmentUpdateSchema(ApiAutoEnvironmentCreateSchema):
    """更新运行环境"""


class ApiAutoEnvironmentOutSchema(ApiAutoEnvironmentCreateSchema, BaseSchema, UserBySchema):
    """运行环境输出"""

    model_config = ConfigDict(from_attributes=True)


class ApiAutoEnvironmentQueryParam:
    """运行环境查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="环境名称"),
        code: str | None = Query(None, description="环境编码"),
        env_group: str | None = Query(None, description="环境分组"),
        is_current: bool | None = Query(None, description="是否当前环境"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.env_group = (QueueEnum.eq.value, env_group)
        self.is_current = (QueueEnum.eq.value, is_current)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
