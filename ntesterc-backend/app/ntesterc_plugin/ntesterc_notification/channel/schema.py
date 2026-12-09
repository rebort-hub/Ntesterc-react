# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema


class NotificationChannelCreateSchema(BaseModel):
    scope_type: str = Field(default="platform", description="platform|project")
    project_id: int | None = Field(default=None, description="项目ID")
    name: str = Field(..., max_length=128, description="渠道名称")
    code: str | None = Field(default=None, max_length=64, description="渠道编码")
    channel_type: str = Field(..., max_length=32, description="渠道类型")
    connection_config: dict = Field(..., description="连接配置（明文，入库前加密）")
    channel_status: str = Field(default="active", description="active|disabled")
    is_default: bool = Field(default=False, description="是否默认")
    remark: str | None = Field(default=None, description="备注")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class NotificationChannelUpdateSchema(NotificationChannelCreateSchema):
    pass


class NotificationChannelOutSchema(BaseSchema, UserBySchema):
    scope_type: str
    project_id: int | None = None
    name: str
    code: str
    channel_type: str
    channel_status: str
    is_default: bool
    remark: str | None = None
    connection_config: dict | None = None
    model_config = ConfigDict(from_attributes=True)


class NotificationChannelQueryParam:
    def __init__(
        self,
        scope_type: str | None = Query(None, description="作用域"),
        project_id: int | None = Query(None, description="项目ID"),
        channel_type: str | None = Query(None, description="渠道类型"),
        channel_status: str | None = Query(None, description="状态"),
        name: str | None = Query(None, description="名称"),
    ) -> None:
        self.scope_type = (QueueEnum.eq.value, scope_type)
        self.project_id = (QueueEnum.eq.value, project_id)
        self.channel_type = (QueueEnum.eq.value, channel_type)
        self.channel_status = (QueueEnum.eq.value, channel_status)
        self.name = (QueueEnum.like.value, name)
