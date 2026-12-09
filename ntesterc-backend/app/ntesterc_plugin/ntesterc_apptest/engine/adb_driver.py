# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import asyncio
import re
import shutil
from typing import Any

from app.ntesterc_core.ntesterc_logging import log

from .base_driver import BaseDeviceDriver, DiscoveredDevice
from .constants import AppPlatform, ConnectionStatus, DeviceKind


class AdbDeviceDriver(BaseDeviceDriver):
    """Android 设备驱动 — 通过 ADB 连接模拟器与真机"""

    platform = AppPlatform.ANDROID.value

    async def discover(self) -> list[DiscoveredDevice]:
        if not shutil.which("adb"):
            log.warning("adb 未安装或不在 PATH，跳过 Android 设备扫描")
            return []
        try:
            proc = await asyncio.create_subprocess_exec(
                "adb",
                "devices",
                "-l",
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, _ = await proc.communicate()
            text = stdout.decode("utf-8", errors="ignore")
        except Exception as exc:
            log.warning(f"adb devices 执行失败: {exc}")
            return []

        devices: list[DiscoveredDevice] = []
        for line in text.splitlines()[1:]:
            line = line.strip()
            if not line:
                continue
            parts = line.split()
            if len(parts) < 2:
                continue
            udid, state = parts[0], parts[1]
            if state not in ("device", "unauthorized", "offline"):
                continue
            model = ""
            for token in parts[2:]:
                if token.startswith("model:"):
                    model = token.split(":", 1)[1].replace("_", " ")
            kind = DeviceKind.EMULATOR.value if udid.startswith("emulator-") else DeviceKind.REAL.value
            status = (
                ConnectionStatus.ONLINE.value
                if state == "device"
                else ConnectionStatus.UNAUTHORIZED.value
                if state == "unauthorized"
                else ConnectionStatus.OFFLINE.value
            )
            devices.append(
                DiscoveredDevice(
                    platform=self.platform,
                    udid=udid,
                    device_name=model or udid,
                    device_kind=kind,
                    connection_status=status,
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
        if not shutil.which("adb"):
            return {"ok": False, "message": "adb 不可用"}
        cmd = ["adb"]
        if host and host not in ("127.0.0.1", "localhost"):
            endpoint = f"{host}:{port or 5037}"
            cmd.extend(["-H", host, "-P", str(port or 5037)])
        cmd.extend(["-s", udid, "shell", "getprop", "ro.build.version.release"])
        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await proc.communicate()
            if proc.returncode != 0:
                return {"ok": False, "message": stderr.decode("utf-8", errors="ignore") or "adb 探测失败"}
            version = stdout.decode("utf-8", errors="ignore").strip()
            return {"ok": True, "os_version": version, "connection_status": ConnectionStatus.ONLINE.value}
        except Exception as exc:
            return {"ok": False, "message": str(exc)}

    async def run_monkey(
        self,
        *,
        udid: str,
        package_name: str,
        event_count: int,
        throttle_ms: int,
        seed: int | None = None,
    ) -> dict[str, Any]:
        if not shutil.which("adb"):
            return {"ok": False, "message": "adb 不可用"}
        cmd = [
            "adb",
            "-s",
            udid,
            "shell",
            "monkey",
            "-p",
            package_name,
            "-v",
            str(event_count),
            "--throttle",
            str(throttle_ms),
        ]
        if seed is not None:
            cmd.extend(["-s", str(seed)])
        try:
            proc = await asyncio.create_subprocess_exec(
                *cmd,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, stderr = await proc.communicate()
            out = stdout.decode("utf-8", errors="ignore")
            err = stderr.decode("utf-8", errors="ignore")
            crashed = "CRASH" in out.upper() or proc.returncode not in (0, None)
            return {
                "ok": not crashed and proc.returncode == 0,
                "exit_code": proc.returncode,
                "stdout": out[-4000:],
                "stderr": err[-2000:],
            }
        except Exception as exc:
            return {"ok": False, "message": str(exc)}
