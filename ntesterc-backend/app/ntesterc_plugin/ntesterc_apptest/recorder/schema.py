# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime
from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppRecorderSessionCreateSchema(BaseModel):
    """创建 APP 录制会话"""

    project_id: int = Field(..., description="项目ID")
    ttl_minutes: int = Field(default=120, ge=5, le=24 * 60, description="会话有效期分钟")
    label: str | None = Field(default=None, max_length=255, description="会话标签")
    device_id: int | None = Field(default=None, description="关联设备ID")
    package_name: str | None = Field(default=None, max_length=256, description="目标应用包名")
    platform: str = Field(default="android", description="平台 android/ios/harmonyos")
    capture_source: str = Field(default="device_mirror", description="采集来源: device_mirror|manual")


class AppRecorderStepUpdateSchema(BaseModel):
    """更新单条录制步骤"""

    action: str | None = Field(default=None, max_length=32, description="动作类型")
    locator: dict[str, Any] | None = Field(default=None, description="定位器")
    value: str | None = Field(default=None, description="输入值等")
    meta: dict[str, Any] | None = Field(default=None, description="扩展元数据")


class AppRecorderSessionOutSchema(BaseSchema, UserBySchema):
    """录制会话输出"""

    project_id: int = Field(..., description="项目ID")
    session_key: str = Field(..., description="会话Key")
    recorder_token: str = Field(..., description="推送令牌")
    session_status: str = Field(..., description="状态")
    expires_at: datetime | None = Field(default=None, description="过期时间")
    step_count: int = Field(default=0, description="步骤数")
    model_config = ConfigDict(from_attributes=True)


class AppRecorderStepPushSchema(BaseModel):
    """推送单条录制步骤"""

    step_order: int = Field(default=0, ge=0, description="步骤序号")
    action: str = Field(default="tap", description="操作类型")
    locator: dict[str, Any] | None = Field(default=None, description="定位器")
    value: str | None = Field(default=None, description="输入值")
    package_name: str | None = Field(default=None, max_length=256, description="包名")
    screenshot_url: str | None = Field(default=None, max_length=1024, description="截图URL")
    recorded_at: datetime | None = Field(default=None, description="录制时间")
    meta: dict[str, Any] | None = Field(default=None, description="扩展元数据")

    @field_validator("action")
    @classmethod
    def _normalize_action(cls, v: str) -> str:
        return (v or "tap").strip().lower()


class AppRecorderStepBatchPushSchema(BaseModel):
    """批量推送步骤"""

    steps: list[AppRecorderStepPushSchema] = Field(default_factory=list, description="步骤列表")


class AppRecorderCaptureSchema(BaseModel):
    """云真机操控事件采集（录制中由前端/Agent 上报）"""

    action: str = Field(..., description="tap|swipe|text|key|home|back|recent|launch_app|screenshot 等")
    x: int | None = None
    y: int | None = None
    x2: int | None = None
    y2: int | None = None
    duration: int | None = Field(default=None, description="滑动/长按时长 ms")
    text: str | None = None
    key_code: str | None = Field(default=None, alias="keyCode")
    package_name: str | None = Field(default=None, alias="packageName")
    locator_type: str | None = None
    locator_value: str | None = None
    meta: dict[str, Any] | None = None

    model_config = ConfigDict(populate_by_name=True)


class AppRecorderImportSchema(BaseModel):
    """将录制步骤导入为用例"""

    step_ids: list[int] = Field(default_factory=list, description="步骤ID列表")
    import_all: bool = Field(default=False, description="导入全部步骤")
    case_name: str | None = Field(default=None, max_length=128, description="用例名称")
    case_code: str | None = Field(default=None, max_length=64, description="用例编码")
    package_name: str | None = Field(default=None, max_length=256, description="包名")


class AppRecorderSessionPatchSchema(BaseModel):
    """更新录制会话元数据"""

    label: str | None = Field(default=None, max_length=255)
    package_name: str | None = Field(default=None, max_length=256)
    device_id: int | None = Field(default=None, description="关联设备ID")


class AppRecorderReorderStepsSchema(BaseModel):
    """按 ID 列表重排步骤顺序"""

    step_ids: list[int] = Field(..., min_length=1, description="步骤 ID 顺序")


class AppRecorderDebugExecuteSchema(BaseModel):
    """单步调试执行"""

    step_id: int = Field(..., ge=1, description="录制步骤 ID")
    device_id: int | None = Field(default=None, description="覆盖会话中的设备 ID")


class AppRecorderSessionQueryParam:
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
