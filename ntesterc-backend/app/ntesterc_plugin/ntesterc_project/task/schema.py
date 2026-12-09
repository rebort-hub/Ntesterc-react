# @author: ntesterc

from datetime import date

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ProjectTaskCreateSchema(BaseModel):
    """创建项目任务"""

    project_id: int = Field(..., description="项目ID")
    requirement_id: int | None = Field(default=None, description="需求ID")
    iteration_id: int | None = Field(default=None, description="迭代ID")
    title: str = Field(..., max_length=256, description="任务标题")
    code: str = Field(..., max_length=64, description="任务编码")
    task_status: str = Field(default="todo", description="任务状态")
    priority: str = Field(default="P2", description="优先级")
    assignee_id: int | None = Field(default=None, description="负责人ID")
    due_date: date | None = Field(default=None, description="截止日期")
    estimate_hours: float | None = Field(default=None, ge=0, description="预估工时")
    actual_hours: float | None = Field(default=None, ge=0, description="实际工时")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="任务描述")

    @field_validator("title", "code")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ProjectTaskUpdateSchema(ProjectTaskCreateSchema):
    """更新项目任务"""


class ProjectTaskOutSchema(ProjectTaskCreateSchema, BaseSchema, UserBySchema):
    """项目任务输出"""

    model_config = ConfigDict(from_attributes=True)


class ProjectTaskQueryParam:
    """项目任务查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        requirement_id: int | None = Query(None, description="需求ID"),
        iteration_id: int | None = Query(None, description="迭代ID"),
        title: str | None = Query(None, description="标题"),
        code: str | None = Query(None, description="编码"),
        task_status: str | None = Query(None, description="任务状态"),
        priority: str | None = Query(None, description="优先级"),
        assignee_id: int | None = Query(None, description="负责人ID"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.requirement_id = (QueueEnum.eq.value, requirement_id)
        self.iteration_id = (QueueEnum.eq.value, iteration_id)
        self.title = (QueueEnum.like.value, title)
        self.code = (QueueEnum.like.value, code)
        self.task_status = (QueueEnum.eq.value, task_status)
        self.priority = (QueueEnum.eq.value, priority)
        self.assignee_id = (QueueEnum.eq.value, assignee_id)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
