# -*- coding: utf-8 -*-
# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class UiAgentCreateSchema(BaseModel):
    """创建测试Agent"""

    name: str = Field(..., description="Agent名称")
    agent_key: str = Field(..., description="Agent唯一标识")
    host_name: str | None = Field(default=None, description="主机名")
    agent_version: str | None = Field(default=None, description="Agent版本")
    browser_type: str = Field(default="chromium", description="浏览器类型")
    agent_status: str = Field(default="offline", description="offline/online/busy")
    agent_token: str | None = Field(default=None, description="通信Token（留空自动生成）")
    concurrency: int = Field(default=1, ge=1, le=32, description="最大并发")
    labels_json: str | None = Field(default=None, description="标签JSON")
    instance_code: str | None = Field(default=None, description="实例展示编码")
    cdp_url: str | None = Field(default=None, description="CDP调试地址")
    current_url: str | None = Field(default=None, description="当前页面URL")
    viewport_width: int | None = Field(default=None, ge=0, description="视口宽度")
    viewport_height: int | None = Field(default=None, ge=0, description="视口高度")
    os_name: str | None = Field(default=None, description="操作系统")
    ip_address: str | None = Field(default=None, description="IP地址")
    preview_image_url: str | None = Field(default=None, description="最近截图URL")
    metrics_json: str | None = Field(default=None, description="运行指标JSON")
    status: str = Field(default="0", description="是否启用(0:启用 1:禁用)")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "agent_key", check_fields=False)
    @classmethod
    def _strip_optional(cls, v: str | None) -> str | None:
        if v is None:
            return v
        v = v.strip()
        return v or None


class UiAgentUpdateSchema(UiAgentCreateSchema):
    """更新测试Agent"""


class UiAgentOutSchema(UiAgentCreateSchema, BaseSchema, UserBySchema):
    """测试Agent输出"""

    model_config = ConfigDict(from_attributes=True)


class UiAgentQueryParam:
    """测试Agent查询参数"""

    def __init__(
        self,
        name: str | None = Query(None, description="Agent名称"),
        agent_key: str | None = Query(None, description="Agent唯一标识"),
        browser_type: str | None = Query(None, description="浏览器类型"),
        agent_status: str | None = Query(None, description="offline/online/busy"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.name = (QueueEnum.like.value, name)
        self.agent_key = (QueueEnum.like.value, agent_key)
        self.browser_type = (QueueEnum.eq.value, browser_type)
        self.agent_status = (QueueEnum.eq.value, agent_status)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
