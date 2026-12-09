# @author: ntesterc

from datetime import date

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class VersionCreateSchema(BaseModel):
    """创建版本"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=64, description="版本名称")
    code: str = Field(..., max_length=32, description="版本号")
    version_status: str = Field(default="draft", description="版本状态")
    release_date: date | None = Field(default=None, description="发布日期")
    change_log: str | None = Field(default=None, max_length=2000, description="变更内容")
    is_current: bool = Field(default=False, description="是否当前版本")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="备注")

    @field_validator("name", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class VersionUpdateSchema(VersionCreateSchema):
    """更新版本"""


class VersionOutSchema(VersionCreateSchema, BaseSchema, UserBySchema):
    """版本输出"""

    model_config = ConfigDict(from_attributes=True)


class VersionQueryParam:
    """版本查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="版本名称"),
        code: str | None = Query(None, description="版本号"),
        version_status: str | None = Query(None, description="版本状态"),
        is_current: bool | None = Query(None, description="是否当前版本"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.version_status = (QueueEnum.eq.value, version_status)
        self.is_current = (QueueEnum.eq.value, is_current)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
