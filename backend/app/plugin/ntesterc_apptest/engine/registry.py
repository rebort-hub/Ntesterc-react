# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

from .adb_driver import AdbDeviceDriver
from .base_driver import BaseDeviceDriver
from .constants import AppPlatform, PLATFORM_DRIVER, DriverTool
from .hdc_driver import HdcDeviceDriver
from .wda_driver import WdaDeviceDriver

_DRIVERS: dict[str, BaseDeviceDriver] = {
    AppPlatform.ANDROID.value: AdbDeviceDriver(),
    AppPlatform.IOS.value: WdaDeviceDriver(),
    AppPlatform.HARMONYOS.value: HdcDeviceDriver(),
}


class DeviceDriverRegistry:
    """按平台获取设备驱动"""

    @staticmethod
    def get(platform: str) -> BaseDeviceDriver:
        driver = _DRIVERS.get(platform)
        if not driver:
            raise ValueError(f"不支持的平台: {platform}")
        return driver

    @staticmethod
    def driver_tool(platform: str) -> str:
        return PLATFORM_DRIVER.get(platform, DriverTool.ADB).value

    @staticmethod
    async def discover_all(platforms: list[str] | None = None) -> list:
        from .base_driver import DiscoveredDevice

        targets = platforms or list(_DRIVERS.keys())
        found: list[DiscoveredDevice] = []
        for p in targets:
            driver = _DRIVERS.get(p)
            if driver:
                found.extend(await driver.discover())
        return found
