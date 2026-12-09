# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import asyncio
import shutil
from typing import Any

from app.ntesterc_core.ntesterc_logging import log

from .base_driver import BaseDeviceDriver, DiscoveredDevice
from .constants import AppPlatform, ConnectionStatus, DeviceKind


class HdcDeviceDriver(BaseDeviceDriver):
    """HarmonyOS 设备驱动 — 通过 HDC 连接模拟器与真机"""

    platform = AppPlatform.HARMONYOS.value

    async def discover(self) -> list[DiscoveredDevice]:
        if not shutil.which("hdc"):
            log.warning("hdc 未安装或不在 PATH，跳过 HarmonyOS 设备扫描")
            return []
        try:
            proc = await asyncio.create_subprocess_exec(
                "hdc",
                "list",
                "targets",
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, _ = await proc.communicate()
            text = stdout.decode("utf-8", errors="ignore")
        except Exception as exc:
            log.warning(f"hdc list targets 执行失败: {exc}")
            return []

        devices: list[DiscoveredDevice] = []
        for line in text.splitlines():
            line = line.strip()
            if not line or line.lower().startswith("targets"):
                continue
            udid = line.split()[0]
            kind = DeviceKind.EMULATOR.value if "emulator" in udid.lower() else DeviceKind.REAL.value
            devices.append(
                DiscoveredDevice(
                    platform=self.platform,
                    udid=udid,
                    device_name=udid,
                    device_kind=kind,
                    connection_status=ConnectionStatus.ONLINE.value,
                )
            )
        return devices

    async def health_check(
        self,
        *,
        udid: str,
        host: str = "127.0.0.1",
        port: int | None = None,
        wda_port: int | None = None,
    ) -> dict[str, Any]:
        if not shutil.which("hdc"):
            return {"ok": False, "message": "hdc 不可用"}
        cmd = ["hdc", "-t", udid, "shell", "param", "get", "const.ohos.apiversion"]
        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await proc.communicate()
            if proc.returncode != 0:
                return {"ok": False, "message": stderr.decode("utf-8", errors="ignore") or "hdc 探测失败"}
            version = stdout.decode("utf-8", errors="ignore").strip()
            return {"ok": True, "os_version": version, "connection_status": ConnectionStatus.ONLINE.value}
        except Exception as exc:
            return {"ok": False, "message": str(exc)}
