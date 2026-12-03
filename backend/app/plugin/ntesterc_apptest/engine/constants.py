# -*- coding: utf-8 -*-
# @author: ntesterc

from enum import Enum


class AppPlatform(str, Enum):
    """移动平台"""

    ANDROID = "android"
    IOS = "ios"
    HARMONYOS = "harmonyos"


class DeviceKind(str, Enum):
    """设备类型"""

    EMULATOR = "emulator"
    REAL = "real"


class ConnectionStatus(str, Enum):
    """设备连接状态"""

    OFFLINE = "offline"
    ONLINE = "online"
    BUSY = "busy"
    UNAUTHORIZED = "unauthorized"


class DriverTool(str, Enum):
    """底层连接工具"""

    ADB = "adb"
    WDA = "wda"
    HDC = "hdc"


PLATFORM_DRIVER: dict[str, DriverTool] = {
    AppPlatform.ANDROID.value: DriverTool.ADB,
    AppPlatform.IOS.value: DriverTool.WDA,
    AppPlatform.HARMONYOS.value: DriverTool.HDC,
}
