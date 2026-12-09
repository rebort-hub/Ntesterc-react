# @author: ntesterc

from datetime import datetime
from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, unwrap_query_default, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoWorkerNodeCreateSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=128, description="节点名称")
    base_url: str = Field(..., max_length=512, description="节点 API 基址")
    node_token: str | None = Field(default=None, max_length=128, description="通信 Token")
    node_role: str = Field(default="slave", max_length=16, description="master/slave")
    node_status: str = Field(default="offline", max_length=16, description="online/offline/busy")
    capacity: int = Field(default=10, ge=1, le=500, description="最大并发")
    remark: str | None = Field(default=None, description="备注")

    @field_validator("name", "base_url")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class ApiAutoWorkerNodeUpdateSchema(ApiAutoWorkerNodeCreateSchema):
    pass


class ApiAutoWorkerNodeOutSchema(ApiAutoWorkerNodeCreateSchema, BaseSchema, UserBySchema):
    node_token: str = Field(..., max_length=128, description="通信 Token")
    last_heartbeat_at: datetime | None = Field(default=None, description="最近心跳")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoWorkerNodeQueryParam:
    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        node_role: str | None = Query(None, description="节点角色"),
        node_status: str | None = Query(None, description="节点状态"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        project_id = unwrap_query_default(project_id)
        node_role = unwrap_query_default(node_role)
        node_status = unwrap_query_default(node_status)
        created_time = unwrap_query_default(created_time)
        self.project_id = (QueueEnum.eq.value, project_id)
        self.node_role = (QueueEnum.eq.value, node_role)
        self.node_status = (QueueEnum.eq.value, node_status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class ApiAutoWorkerHeartbeatSchema(BaseModel):
    project_id: int = Field(..., description="项目ID")
    node_token: str = Field(..., description="节点 Token")


class ApiAutoWorkerRemoteBatchSchema(BaseModel):
    execution_id: int = Field(..., description="批量作业执行ID")
    batch_id: int = Field(..., description="批量作业ID")
    environment_id: int | None = Field(default=None, description="环境ID")
    runtime_overrides: dict[str, Any] | None = Field(default=None, description="额外变量")


class ApiAutoWorkerRemoteStressSchema(BaseModel):
    request_snapshot: dict[str, Any] = Field(..., description="接口快照")
    concurrency: int = Field(default=5, ge=1, le=500)
    total_requests: int = Field(default=50, ge=1, le=100_000)
    environment_id: int | None = Field(default=None, description="环境ID")
    extra_vars: dict[str, Any] | None = Field(default=None, description="额外变量")
