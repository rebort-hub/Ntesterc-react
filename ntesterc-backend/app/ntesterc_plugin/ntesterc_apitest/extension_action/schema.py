# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema


class ApiAutoExtensionActionCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=128, description="动作名称")
    action_type: str = Field(default="python", description="python|http_template")
    script: str | None = Field(default=None, description="Python 脚本")
    config: dict | None = Field(default=None, description="扩展配置")
    description: str | None = Field(default=None, description="描述")
    action_status: str = Field(default="active", description="active/disabled")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ApiAutoExtensionActionUpdateSchema(ApiAutoExtensionActionCreateSchema):
    pass


class ApiAutoExtensionActionOutSchema(ApiAutoExtensionActionCreateSchema, BaseSchema, UserBySchema):
    model_config = ConfigDict(from_attributes=True)


class ApiAutoExtensionActionQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="名称"),
        action_status: str | None = Query(None, description="状态"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.action_status = (QueueEnum.eq.value, action_status)
