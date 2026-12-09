# @author: ntesterc

from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoStressRunSchema(BaseModel):
    """执行压测"""

    environment_id: int | None = Field(default=None, description="环境ID")
    auth_profile_id: int | None = Field(default=None, description="鉴权配置ID")
    concurrency: int = Field(default=10, ge=1, le=500, description="并发数")
    total_requests: int = Field(default=100, ge=1, le=100_000, description="总请求数")
    extra_vars: dict[str, Any] | None = Field(default=None, description="额外变量")
    distributed: bool = Field(default=False, description="是否分布式 Slave 压测")


class ApiAutoStressJobCreateSchema(BaseModel):
    """创建压测任务（内部）"""

    project_id: int = Field(..., description="项目ID")
    request_id: int | None = Field(default=None, description="接口ID")
    name: str = Field(default="stress", max_length=255, description="任务名称")
    config: dict[str, Any] | None = Field(default=None, description="压测配置")
    report: dict[str, Any] | None = Field(default=None, description="压测报告")
    job_status: str = Field(default="pending", description="任务状态")
    error_message: str | None = Field(default=None, description="失败原因")


class ApiAutoStressJobUpdateSchema(ApiAutoStressJobCreateSchema):
    """更新压测任务"""


class ApiAutoStressJobOutSchema(ApiAutoStressJobCreateSchema, BaseSchema, UserBySchema):
    """压测任务输出"""

    model_config = ConfigDict(from_attributes=True)


class ApiAutoStressJobQueryParam:
    """压测任务查询参数"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        request_id: int | None = Query(None, description="接口ID"),
        job_status: str | None = Query(None, description="任务状态"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.request_id = (QueueEnum.eq.value, request_id)
        self.job_status = (QueueEnum.eq.value, job_status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
