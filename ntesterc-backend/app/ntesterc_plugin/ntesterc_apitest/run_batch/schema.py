# @author: ntesterc

import uuid
from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoRunBatchItemSchema(BaseModel):
    """批量作业项"""

    type: str = Field(..., description="request|test_case|collection")
    target_id: int = Field(..., description="目标ID")
    order: int = Field(default=0, description="排序")
    enabled: bool = Field(default=True, description="是否启用")
    name: str | None = Field(default=None, description="显示名称")


class ApiAutoRunBatchCreateSchema(BaseModel):
    """创建批量作业"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=256, description="作业名称")
    code: str | None = Field(default=None, max_length=64, description="作业编码")
    items: list[dict[str, Any]] | None = Field(default=None, description="作业项")
    environment_id: int | None = Field(default=None, description="默认环境ID")
    runtime_overrides: dict[str, Any] | None = Field(default=None, description="变量覆盖")
    fail_fast: bool = Field(default=True, description="遇错即停")
    retry_policy: dict[str, Any] | None = Field(default=None, description="重试策略")
    notify_config: dict[str, Any] | None = Field(default=None, description="通知配置")
    schedule_config: dict[str, Any] | None = Field(default=None, description="定时调度配置")
    publish_gate: bool = Field(default=True, description="是否启用发布门禁")
    batch_status: str = Field(default="draft", description="状态")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ApiAutoRunBatchUpdateSchema(ApiAutoRunBatchCreateSchema):
    """更新批量作业"""


class ApiAutoRunBatchOutSchema(ApiAutoRunBatchCreateSchema, BaseSchema, UserBySchema):
    """批量作业输出"""

    code: str = Field(..., max_length=64, description="作业编码")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoRunBatchRunSchema(BaseModel):
    """触发批量作业执行"""

    environment_id: int | None = Field(default=None, description="环境ID，覆盖作业默认")
    runtime_overrides: dict[str, Any] | None = Field(default=None, description="执行时变量覆盖")
    async_mode: bool = Field(default=True, description="是否异步执行")
    distributed: bool = Field(default=False, description="是否分发到 Slave 节点执行")
    from_invoke: bool = Field(default=False, description="是否来自 Invoke CI 调用")


class ApiAutoRunBatchExecutionOutSchema(BaseSchema, UserBySchema):
    """批量作业执行输出"""

    project_id: int
    batch_id: int
    environment_id: int | None = None
    run_status: str
    progress: int
    total_items: int
    passed_items: int
    failed_items: int
    runtime_overrides: dict[str, Any] | None = None
    result_summary: dict[str, Any] | None = None
    cancel_requested: bool = False
    error_message: str | None = None
    worker_node_id: int | None = None
    report_id: int | None = None
    started_at: DateTimeStr | None = None
    finished_at: DateTimeStr | None = None
    model_config = ConfigDict(from_attributes=True)


class ApiAutoRunBatchQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="名称"),
        code: str | None = Query(None, description="编码"),
        batch_status: str | None = Query(None, description="状态"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.batch_status = (QueueEnum.eq.value, batch_status)


class ApiAutoRunBatchExecutionQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        batch_id: int | None = Query(None, description="作业ID"),
        run_status: str | None = Query(None, description="执行状态"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.batch_id = (QueueEnum.eq.value, batch_id)
        self.run_status = (QueueEnum.eq.value, run_status)
