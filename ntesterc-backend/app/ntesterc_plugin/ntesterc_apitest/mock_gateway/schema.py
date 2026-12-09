# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoMockRuleItemSchema(BaseModel):
    """单条 Mock 规则"""

    rule_key: str | None = Field(default=None, max_length=64, description="规则唯一键")
    request_id: int | None = Field(default=None, description="关联接口ID")
    name: str = Field(default="", max_length=256, description="规则名称")
    method: str = Field(default="GET", description="HTTP方法")
    path_pattern: str = Field(default="/", max_length=512, description="路径匹配")
    enabled: bool = Field(default=True, description="是否启用")
    status_code: int = Field(default=200, ge=100, le=599, description="响应状态码")
    delay_ms: int = Field(default=0, ge=0, le=60000, description="延迟毫秒")
    response_headers: dict[str, str] | None = Field(default=None, description="响应头")
    response_body: str | None = Field(default=None, description="响应体")
    response_mode: str = Field(default="static", description="响应模式: static|python")
    response_script: str | None = Field(default=None, description="Python动态响应脚本")
    sort_order: int = Field(default=0, description="排序")

    @field_validator("method")
    @classmethod
    def _normalize_method(cls, v: str) -> str:
        return v.strip().upper() or "GET"


class ApiAutoMockConfigSchema(BaseModel):
    """集合 Mock 网关配置"""

    enabled: bool = Field(default=False, description="是否启用Mock")
    tag: str = Field(default="default", max_length=64, description="Mock标签")
    base_path: str = Field(default="", max_length=512, description="基础路径前缀")

    @field_validator("tag")
    @classmethod
    def _strip_tag(cls, v: str) -> str:
        v = (v or "default").strip() or "default"
        return v.replace("/", "_")


class ApiAutoMockSyncSchema(BaseModel):
    """同步集合 Mock 配置与规则"""

    collection_id: int = Field(..., description="集合ID")
    mock_config: ApiAutoMockConfigSchema = Field(default_factory=ApiAutoMockConfigSchema)
    rules: list[ApiAutoMockRuleItemSchema] = Field(default_factory=list)


class ApiAutoMockRuleOutSchema(ApiAutoMockRuleItemSchema, BaseSchema, UserBySchema):
    """Mock 规则输出"""

    project_id: int = Field(..., description="项目ID")
    collection_id: int = Field(..., description="集合ID")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoMockRuleQueryParam:
    """Mock 规则查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        collection_id: int | None = Query(None, description="集合ID"),
        enabled: bool | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.collection_id = (QueueEnum.eq.value, collection_id)
        if enabled is not None:
            self.enabled = (QueueEnum.eq.value, enabled)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class ApiAutoMockPreviewSchema(BaseModel):
    """Mock 地址预览"""

    project_id: int
    collection_id: int
    tag: str
    base_url: str
    example_path: str
