# -*- coding: utf-8 -*-
# @author: ntesterc

from datetime import datetime
from typing import Any

from fastapi import Query
from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.ntesterc_common.ntesterc_enums import QueueEnum
from app.ntesterc_core.ntesterc_base_schema import BaseSchema, UserBySchema
from app.ntesterc_core.ntesterc_validator import DateTimeStr


class AppDeviceCreateSchema(BaseModel):
    """注册设备"""

    project_id: int = Field(..., description="项目ID")
    name: str = Field(..., max_length=128, description="设备名称")
    code: str = Field(..., max_length=64, description="设备编码")
    platform: str = Field(default="android", description="android/ios/harmonyos")
    device_kind: str = Field(default="real", description="emulator/real")
    udid: str = Field(..., max_length=128, description="设备UDID/序列号")
    device_name: str | None = Field(default=None, max_length=128, description="系统设备名")
    host: str = Field(default="127.0.0.1", max_length=64, description="连接主机")
    port: int | None = Field(default=None, description="端口")
    wda_port: int | None = Field(default=8100, description="iOS WDA 端口")
    os_version: str | None = Field(default=None, description="系统版本")
    brand: str | None = Field(default=None, max_length=64, description="设备品牌")
    file_path: str | None = Field(default=None, description="设备封面图URL")
    device_info: dict | None = Field(default=None, description="设备规格JSON")
    device_status: str = Field(default="active", description="active/disabled")
    extra_config: str | None = Field(default=None, description="扩展配置JSON")
    status: str = Field(default="0", description="是否启用")
    description: str | None = Field(default=None, description="描述")

    @field_validator("name", "code", "udid")
    @classmethod
    def _strip_required(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("不能为空")
        return v


class AppDeviceUpdateSchema(AppDeviceCreateSchema):
    """更新设备"""


class AppDeviceOutSchema(AppDeviceCreateSchema, BaseSchema, UserBySchema):
    """设备输出"""

    connection_status: str = Field(default="offline", description="连接状态")
    session_task_id: str | None = Field(default=None, description="占用任务")
    last_seen_at: datetime | None = Field(default=None, description="最近在线")
    agent_host_id: int | None = Field(default=None, description="绑定的设备云节点 Agent ID")
    stream_mode: str | None = Field(default=None, description="推流模式 scrcpy/adb/wda/hdc")

    model_config = ConfigDict(from_attributes=True)


class AppDeviceQueryParam:
    """设备查询"""

    def __init__(
        self,
        project_id: int | None = Query(None, description="项目ID"),
        name: str | None = Query(None, description="设备名称"),
        code: str | None = Query(None, description="设备编码"),
        platform: str | None = Query(None, description="平台"),
        device_kind: str | None = Query(None, description="设备类型"),
        connection_status: str | None = Query(None, description="连接状态"),
        device_status: str | None = Query(None, description="业务状态"),
        brand: str | None = Query(None, description="设备品牌"),
        os_version: str | None = Query(None, description="系统版本"),
        status: str | None = Query(None, description="是否启用"),
        created_time: list[DateTimeStr] | None = Query(None, description="创建时间"),
    ) -> None:
        self.project_id = (QueueEnum.eq.value, project_id)
        self.name = (QueueEnum.like.value, name)
        self.code = (QueueEnum.like.value, code)
        self.platform = (QueueEnum.eq.value, platform)
        self.device_kind = (QueueEnum.eq.value, device_kind)
        self.connection_status = (QueueEnum.eq.value, connection_status)
        self.device_status = (QueueEnum.eq.value, device_status)
        self.brand = (QueueEnum.eq.value, brand)
        self.os_version = (QueueEnum.like.value, os_version)
        if status:
            self.status = (QueueEnum.eq.value, status)
        if created_time and len(created_time) == 2:
            self.created_time = (QueueEnum.between.value, (created_time[0], created_time[1]))


class AppDeviceDiscoverSchema(BaseModel):
    """扫描设备"""

    project_id: int = Field(..., description="项目ID")
    platforms: list[str] | None = Field(
        default=None, description="限定平台，默认扫描 android/ios/harmonyos"
    )
    auto_register: bool = Field(default=False, description="是否自动注册新发现的设备")


class AppDeviceHealthSchema(BaseModel):
    """健康检查响应"""

    ok: bool
    connection_status: str | None = None
    os_version: str | None = None
    message: str | None = None


class AppDeviceCatalogFiltersSchema(BaseModel):
    """设备库筛选项"""

    brands: list[str] = Field(default_factory=list)
    os_versions: list[str] = Field(default_factory=list)
    resolutions: list[str] = Field(default_factory=list)


class AppDeviceDriverProbeSchema(BaseModel):
    """探测远程驱动（Appium / AiTest / Hypium 网关）连通性"""

    platform: str = Field(default="android", description="android/ios/harmonyos")
    execution_engine: str | None = Field(default=None, description="adb/appium/hypium/hdc")
    driver_transport: str | None = Field(
        default=None,
        description="appium_server | aitest | hypium_gateway | hypium_local",
    )
    appium_server: str | None = Field(default=None, description="Appium Server 根地址，如 http://192.168.1.8:4723")
    aitest_server: str | None = Field(default=None, description="AiTest/uitest 端点 host:port，默认 8012")
    hypium_server: str | None = Field(default=None, description="Hypium HTTP 网关地址")
    device_id: int | None = Field(default=None, description="可选：合并设备已保存的 extra_config")


class AppDeviceDriverProbeResultSchema(BaseModel):
    ok: bool
    transport: str | None = None
    endpoint: str | None = None
    message: str
    status_code: int | None = None
    detail: Any | None = None
