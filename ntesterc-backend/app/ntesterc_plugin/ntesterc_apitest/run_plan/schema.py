# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoRunPlanCreateSchema(BaseModel):
    """创建多环境执行计划"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=256, description="计划名称")
    code: str | None = Field(default=None, max_length=64, description="计划编码")
    batch_id: int = Field(..., description="批量作业ID")
    environment_ids: list[int] | None = Field(default=None, description="环境ID列表")
    execute_strategy: str = Field(
        default="sequential_environments",
        description="parallel_environments|sequential_environments",
    )
    runtime_overrides: dict[str, Any] | None = Field(default=None, description="变量覆盖")
    plan_status: str = Field(default="draft", description="状态")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ApiAutoRunPlanUpdateSchema(ApiAutoRunPlanCreateSchema):
    """更新多环境执行计划"""


class ApiAutoRunPlanOutSchema(ApiAutoRunPlanCreateSchema, BaseSchema, UserBySchema):
    """多环境计划输出"""

    code: str = Field(..., max_length=64, description="计划编码")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoRunPlanRunSchema(BaseModel):
    """触发多环境计划执行"""

    runtime_overrides: dict[str, Any] | None = Field(default=None, description="执行时变量覆盖")
    async_mode: bool = Field(default=True, description="是否异步执行")


class ApiAutoRunPlanExecutionOutSchema(BaseSchema, UserBySchema):
    """多环境计划执行输出"""

    project_id: int
    plan_id: int
    run_status: str
    progress: int
    environment_results: list[dict[str, Any]] | None = None
    error_message: str | None = None
    started_at: DateTimeStr | None = None
    finished_at: DateTimeStr | None = None
    model_config = ConfigDict(from_attributes=True)


class ApiAutoRunPlanQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="名称"),
        plan_status: str | None = Query(None, description="状态"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.plan_status = (QueueEnum.eq.value, plan_status)


class ApiAutoRunPlanExecutionQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        plan_id: int | None = Query(None, description="计划ID"),
        run_status: str | None = Query(None, description="执行状态"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.plan_id = (QueueEnum.eq.value, plan_id)
        self.run_status = (QueueEnum.eq.value, run_status)
