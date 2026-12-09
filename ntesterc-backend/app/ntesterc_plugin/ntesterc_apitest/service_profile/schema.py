# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema


class ApiAutoServiceProfileCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=128, description="名称")
    code: str | None = Field(default=None, max_length=64, description="编码")
    profile_type: str = Field(default="mysql", description="mysql/postgres/redis/sqlite")
    connection_config: dict = Field(..., description="连接配置（明文，入库前加密）")
    profile_status: str = Field(default="active", description="active/disabled")
    remark: str | None = Field(default=None, description="备注")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ApiAutoServiceProfileUpdateSchema(ApiAutoServiceProfileCreateSchema):
    pass


class ApiAutoServiceProfileOutSchema(BaseSchema, UserBySchema):
    project_id: int
    name: str
    code: str
    profile_type: str
    profile_status: str
    remark: str | None = None
    model_config = ConfigDict(from_attributes=True)


class ApiAutoServiceProfileQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        profile_type: str | None = Query(None, description="类型"),
        profile_status: str | None = Query(None, description="状态"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.profile_type = (QueueEnum.eq.value, profile_type)
        self.profile_status = (QueueEnum.eq.value, profile_status)
