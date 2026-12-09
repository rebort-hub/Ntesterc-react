# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import asyncio
import shutil
from typing import Any

from app.ntesterc_core.ntesterc_logging import log

from .base_driver import BaseDeviceDriver, DiscoveredDevice
from .constants import AppPlatform, ConnectionStatus, DeviceKind


class WdaDeviceDriver(BaseDeviceDriver):
    """iOS 设备驱动 — 通过 WebDriverAgent (WDA) HTTP 服务连接"""

    platform = AppPlatform.IOS.value

    async def discover(self) -> list[DiscoveredDevice]:
        """WDA 需预先配置 endpoint，扫描阶段仅返回本机 idevice 列表（若可用）。"""
        if not shutil.which("idevice_id"):
            log.info("idevice_id 未安装，iOS 设备扫描依赖手动注册 WDA endpoint")
            return []
        try:
            proc = await asyncio.create_subprocess_exec(
                "idevice_id",
                "-l",
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE,
            )
            stdout, _ = await proc.communicate()
            udids = [x.strip() for x in stdout.decode("utf-8", errors="ignore").splitlines() if x.strip()]
        except Exception as exc:
            log.warning(f"idevice_id 执行失败: {exc}")
            return []

        return [
            DiscoveredDevice(
                platform=self.platform,
                udid=udid,
                device_name=udid,
                device_kind=DeviceKind.REAL.value,
                connection_status=ConnectionStatus.OFFLINE.value,
                extra={"requires_wda": True},
            )
            for udid in udids
        ]

    async def health_check(
        self,
        *,
        udid: str,
        host: str = "127.0.0.1",
        port: int | None = None,
        wda_port: int | None = None,
    ) -> dict[str, Any]:
        wda_port = wda_port or port or 8100
        url = f"http://{host}:{wda_port}/status"
        try:
            import httpx

            async with httpx.AsyncClient(timeout=5.0) as client:
                resp = await client.get(url)
                if resp.status_code != 200:
                    return {"ok": False, "message": f"WDA status HTTP {resp.status_code}"}
                data = resp.json()
                value = data.get("value", data)
                return {
                    "ok": True,
                    "connection_status": ConnectionStatus.ONLINE.value,
                    "wda_ready": value.get("ready", True),
                    "os_version": value.get("os", {}).get("version") if isinstance(value.get("os"), dict) else None,
                    "udid": udid,
                }
        except Exception as exc:
            return {"ok": False, "message": f"WDA 不可达: {exc}"}
