# @author: ntesterc

from datetime import datetime
from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class ApiAutoCaptureSessionCreateSchema(BaseModel):
    """创建录制会话"""

    project_id: int = Field(..., description="项目ID")
    ttl_minutes: int = Field(default=60, ge=5, le=24 * 60, description="会话有效期分钟")
    label: str | None = Field(default=None, max_length=255, description="会话标签")


class ApiAutoCaptureSessionOutSchema(BaseSchema, UserBySchema):
    """录制会话输出"""

    project_id: int = Field(..., description="项目ID")
    session_key: str = Field(..., description="会话Key")
    capture_token: str = Field(..., description="推送令牌")
    session_status: str = Field(..., description="状态")
    expires_at: datetime | None = Field(default=None, description="过期时间")
    entry_count: int = Field(default=0, description="条目数")
    model_config = ConfigDict(from_attributes=True)


class ApiAutoCaptureEntryPushSchema(BaseModel):
    """插件推送单条流量"""

    method: str = Field(default="GET", description="HTTP方法")
    url: str = Field(..., max_length=4000, description="完整URL")
    status_code: int | None = Field(default=None, description="响应状态码")
    request_headers: dict[str, Any] | None = Field(default=None, description="请求头")
    response_headers: dict[str, Any] | None = Field(default=None, description="响应头")
    request_body: str | None = Field(default=None, description="请求体")
    response_body: str | None = Field(default=None, description="响应体")
    duration_ms: int | None = Field(default=None, description="耗时毫秒")
    captured_at: datetime | None = Field(default=None, description="捕获时间")

    @field_validator("method")
    @classmethod
    def _normalize_method(cls, v: str) -> str:
        return (v or "GET").strip().upper()


class ApiAutoCaptureEntryBatchPushSchema(BaseModel):
    """批量推送流量"""

    entries: list[ApiAutoCaptureEntryPushSchema] = Field(default_factory=list, description="流量列表")


class ApiAutoCaptureImportSchema(BaseModel):
    """将录制流量导入为接口"""

    entry_ids: list[int] = Field(default_factory=list, description="条目ID列表")
    folder_id: int | None = Field(default=None, description="目标目录ID")
    import_all: bool = Field(default=False, description="导入全部未处理条目")


class ApiAutoCaptureSessionQueryParam:
    """录制会话查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        session_status: str | None = Query(None, description="会话状态"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间范围"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.session_status = (QueueEnum.eq.value, session_status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
