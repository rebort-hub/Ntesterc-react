# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppMonkeyTaskCreateSchema(BaseModel):
    """创建 Monkey 任务"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=128, description="任务名称")
    code: str = Field(..., max_length=64, description="任务编码")
    platform: str = Field(default="android", description="android/ios/harmonyos")
    device_id: int | None = Field(default=None, description="设备ID")
    package_name: str = Field(..., max_length=256, description="包名/bundleId")
    event_count: int = Field(default=1000, ge=1, le=1_000_000, description="事件数")
    throttle_ms: int = Field(default=300, ge=0, le=60_000, description="事件间隔ms")
    seed: int | None = Field(default=None, description="随机种子")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "code", "package_name")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class AppMonkeyTaskUpdateSchema(AppMonkeyTaskCreateSchema):
    """更新 Monkey 任务"""


class AppMonkeyTaskOutSchema(AppMonkeyTaskCreateSchema, BaseSchema, UserBySchema):
    """Monkey 任务输出"""

    task_status: str = Field(default="draft", description="任务状态")
    progress: int = Field(default=0, description="进度")
    result_summary: str | None = Field(default=None, description="结果摘要")
    started_at: datetime | None = Field(default=None, description="开始时间")
    finished_at: datetime | None = Field(default=None, description="结束时间")

    model_config = ConfigDict(from_attributes=True)


class AppMonkeyTaskQueryParam:
    """Monkey 任务查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="任务名称"),
        code: str | None = Query(None, description="任务编码"),
        platform: str | None = Query(None, description="平台"),
        device_id: int | None = Query(None, description="设备ID"),
        task_status: str | None = Query(None, description="任务状态"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.platform = (QueueEnum.eq.value, platform)
        self.device_id = (QueueEnum.eq.value, device_id)
        self.task_status = (QueueEnum.eq.value, task_status)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
