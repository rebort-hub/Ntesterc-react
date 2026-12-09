# @author: ntesterc

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class RequirementCreateSchema(BaseModel):
    """创建需求"""

    project_id: int = Field(..., description="项目ID")
    iteration_id: int | None = Field(default=None, description="迭代ID")
    parent_id: int | None = Field(default=None, description="父需求ID")
    title: str = Field(..., max_length=256, description="需求标题")
    code: str = Field(..., max_length=64, description="需求编码")
    requirement_type: str = Field(default="story", description="epic/story/task/functional")
    priority: str = Field(default="P2", description="优先级")
    requirement_status: str = Field(default="draft", description="需求状态")
    assignee_id: int | None = Field(default=None, description="负责人ID")
    content: str | None = Field(default=None, description="需求描述")
    acceptance_criteria: str | None = Field(default=None, description="验收标准")
    sort_order: int = Field(default=0, ge=0, description="排序")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="备注")

    @field_validator("title", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class RequirementUpdateSchema(RequirementCreateSchema):
    """更新需求"""


class RequirementOutSchema(RequirementCreateSchema, BaseSchema, UserBySchema):
    """需求输出"""

    model_config = ConfigDict(from_attributes=True)


class RequirementQueryParam:
    """需求查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        iteration_id: int | None = Query(None, description="迭代ID"),
        title: str | None = Query(None, description="标题"),
        code: str | None = Query(None, description="编码"),
        requirement_type: str | None = Query(None, description="需求类型"),
        requirement_status: str | None = Query(None, description="需求状态"),
        priority: str | None = Query(None, description="优先级"),
        assignee_id: int | None = Query(None, description="负责人ID"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.iteration_id = (QueueEnum.eq.value, iteration_id)
        self.title = (QueueEnum.like.value, title)
        self.code = (QueueEnum.like.value, code)
        self.requirement_type = (QueueEnum.eq.value, requirement_type)
        self.requirement_status = (QueueEnum.eq.value, requirement_status)
        self.priority = (QueueEnum.eq.value, priority)
        self.assignee_id = (QueueEnum.eq.value, assignee_id)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
