# @author: ntesterc

from pydantic import BaseModel, Field


class NotificationSendSchema(BaseModel):
    channel_id: int | None = Field(default=None, description="渠道ID")
    channel_code: str | None = Field(default=None, description="渠道编码")
    scope_type: str = Field(default="platform", description="platform|project")
    project_id: int | None = Field(default=None, description="项目ID")
    title: str = Field(default="", max_length=512, description="标题")
    content: str = Field(..., description="内容")
    recipients: list[str] | None = Field(default=None, description="接收方")
    msg_type: str = Field(default="text", description="text|markdown|html")
    source_module: str | None = Field(default=None, description="来源模块")
    source_ref: str | None = Field(default=None, description="来源引用")
