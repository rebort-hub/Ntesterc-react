# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


@dataclass
class DiscoveredDevice:
    """扫描发现的设备"""

    platform: str
    udid: str
    device_name: str = ""
    device_kind: str = "real"
    os_version: str | None = None
    connection_status: str = "online"
    host: str = "127.0.0.1"
    port: int | None = None
    extra: dict[str, Any] = field(default_factory=dict)


class BaseDeviceDriver(ABC):
    """设备驱动抽象：Android ADB / iOS WDA / HarmonyOS HDC"""

    platform: str

    @abstractmethod
    async def discover(self) -> list[DiscoveredDevice]:
        """扫描本机可用设备"""

    @abstractmethod
    async def health_check(
        self,
        *,
        udid: str,
        host: str = "127.0.0.1",
        port: int | None = None,
        wda_port: int | None = None,
    ) -> dict[str, Any]:
        """探测单设备连通性"""
