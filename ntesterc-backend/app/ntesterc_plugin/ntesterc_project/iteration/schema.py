# @author: ntesterc

from datetime import date

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class IterationCreateSchema(BaseModel):
    """创建迭代"""

    project_id: int = Field(..., description="项目ID")
    version_id: int | None = Field(default=None, description="版本ID")
    name: str = Field(..., max_length=128, description="迭代名称")
    code: str = Field(..., max_length=64, description="迭代编码")
    iteration_status: str = Field(default="planned", description="迭代状态")
    start_date: date | None = Field(default=None, description="开始日期")
    end_date: date | None = Field(default=None, description="结束日期")
    goal: str | None = Field(default=None, description="迭代目标")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="备注")

    @field_validator("name", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class IterationUpdateSchema(IterationCreateSchema):
    """更新迭代"""


class IterationOutSchema(IterationCreateSchema, BaseSchema, UserBySchema):
    """迭代输出"""

    model_config = ConfigDict(from_attributes=True)


class IterationQueryParam:
    """迭代查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        version_id: int | None = Query(None, description="版本ID"),
        name: str | None = Query(None, description="名称"),
        code: str | None = Query(None, description="编码"),
        iteration_status: str | None = Query(None, description="迭代状态"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.version_id = (QueueEnum.eq.value, version_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.iteration_status = (QueueEnum.eq.value, iteration_status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
