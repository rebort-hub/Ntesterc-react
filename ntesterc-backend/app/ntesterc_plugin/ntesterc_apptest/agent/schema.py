# -*- coding: utf-8 -*-
# @author: ntesterc
"""APP DeviceNode Agent 请求/响应模型（camelCase 别名兼容 DeviceNode）。"""

from __future__ import annotations

from typing import Any, Literal

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr

DevicePlatform = Literal["android", "ios", "harmony", "harmonyos"]
ControlAction = Literal[
    "tap",
    "swipe",
    "text",
    "key",
    "home",
    "back",
    "recent",
    "rotate",
    "volume",
    "screenshot",
    "launch_app",
    "power",
]


class AgentPairTokenBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    project_id: int = Field(..., alias="projectId", description="项目ID（注册设备必需）")
    group_id: int | None = Field(None, alias="groupId")
    ttl_seconds: int = Field(default=900, alias="ttlSeconds", ge=60, le=3600)
    server_url: str | None = Field(
        default=None,
        alias="serverUrl",
        description="节点访问平台的 API 根地址；留空则按当前请求 Host 推断",
    )


class AgentRegisterBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    pair_token: str = Field(..., min_length=8, alias="pairToken")
    name: str = Field(..., min_length=1, max_length=128)
    host_name: str = Field(default="", alias="hostName")
    os_name: str = Field(default="", alias="osName")
    agent_version: str = Field(default="1.0.0", alias="agentVersion")
    capabilities: dict[str, Any] = Field(default_factory=dict)


class DiscoveredDeviceItem(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    udid: str = Field(..., min_length=1)
    name: str = ""
    platform: DevicePlatform = "android"
    os_version: str = Field(default="", alias="osVersion")
    resolution: str = ""
    ip: str = ""
    is_emulator: bool = Field(default=False, alias="isEmulator")
    model: str = ""
    manufacturer: str = ""
    connection: str = ""
    stream_mode: str = Field(default="scrcpy", alias="streamMode")


class AgentHeartbeatBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    status: Literal["online", "idle", "busy"] = "online"
    metrics: dict[str, Any] = Field(default_factory=dict)
    devices: list[DiscoveredDeviceItem] = Field(default_factory=list)


class DeviceControlBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    action: ControlAction
    x: int | None = None
    y: int | None = None
    x2: int | None = None
    y2: int | None = None
    duration: int | None = Field(None, description="滑动时长 ms")
    text: str | None = None
    key_code: str | None = Field(None, alias="keyCode")
    orientation: int | None = None
    direction: Literal["up", "down", "mute"] | None = None
    relative: bool | None = Field(None, description="群控时 x/y 为万分比坐标")
    package: str | None = Field(None, alias="packageName")


class LaunchAppBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    package_name: str = Field(..., min_length=1, alias="packageName")


class ShellExecBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    command: str = Field(..., min_length=1)
    timeout_ms: int = Field(default=15000, alias="timeoutMs", ge=1000, le=120000)


class AdbExecBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    args: list[str] = Field(..., min_length=1)
    timeout_ms: int = Field(default=15000, alias="timeoutMs", ge=1000, le=120000)


class PerfSampleBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    package_name: str | None = Field(default=None, alias="packageName")


class GroupControlBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    device_ids: list[int] = Field(..., min_length=1, alias="deviceIds")
    control: DeviceControlBody


class SessionAcquireBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    mode: Literal["control", "view"] = "control"
    ttl_seconds: int = Field(default=1800, alias="ttlSeconds", ge=60, le=7200)


class UiTreeReportBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    device_id: int = Field(..., alias="deviceId")
    tree: dict[str, Any] = Field(default_factory=dict)


LocatorStrategy = Literal["id", "xpath", "accessibility_id", "class_name", "android_uiautomator"]


class LocatorValidateBody(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    locator_type: LocatorStrategy = Field(..., alias="locatorType")
    locator_value: str = Field(..., min_length=1, alias="locatorValue")


class AppDeviceAgentCreateSchema(BaseModel):
    """创建 Agent（内部/CRUD）"""

    name: str = Field(..., max_length=128)
    host_name: str | None = Field(default=None, max_length=128)
    agent_status: str = Field(default="offline")
    os_name: str | None = Field(default=None)
    agent_version: str | None = Field(default=None)
    agent_token: str = Field(default="")
    agent_code: str | None = Field(default=None)
    capabilities_json: str | None = Field(default=None)
    metrics_json: str | None = Field(default=None)
    project_id: int | None = Field(default=None)
    status: str = Field(default="0")
    description: str | None = Field(default=None)

    @field_validator("name")
    @classmethod
    def _strip_name(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class AppDeviceAgentUpdateSchema(AppDeviceAgentCreateSchema):
    """更新 Agent"""


class AppDeviceAgentOutSchema(AppDeviceAgentCreateSchema, BaseSchema, UserBySchema):
    """Agent 输出"""

    model_config = ConfigDict(from_attributes=True)


class AppDeviceAgentQueryParam:
    """Agent 查询"""

    def __init__(
        self,
        name: str | None = Query(None, description="Agent名称"),
        agent_status: str | None = Query(None, description="online/offline/busy"),
        project_id: int | None = Query(None, description="项目ID"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间"),
    ) -> None:
        self.name = (QueueEnum.like.value, name)
        self.agent_status = (QueueEnum.eq.value, agent_status)
        self.project_id = (QueueEnum.eq.value, project_id)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))
