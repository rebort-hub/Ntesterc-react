# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import asyncio
from typing import Any


class NetworkCaptureProbe:
    """网络抓包探测（Android logcat 摘要，可扩展 mitmproxy）"""

    async def start(self, *, platform: str, udid: str) -> dict[str, Any]:
        if platform != "android":
            return {"ok": False, "message": f"平台 {platform} 抓包尚未实现"}
        proc = await asyncio.create_subprocess_exec(
            "adb",
            "-s",
            udid,
            "shell",
            "logcat",
            "-c",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        await proc.communicate()
        return {"ok": True, "message": "已清空 logcat，开始记录"}

    async def stop(
        self,
        *,
        platform: str,
        udid: str,
        filter_host: str | None = None,
    ) -> dict[str, Any]:
        if platform != "android":
            return {"ok": False, "message": f"平台 {platform} 抓包尚未实现"}
        proc = await asyncio.create_subprocess_exec(
            "adb",
            "-s",
            udid,
            "shell",
            "logcat",
            "-d",
            "-t",
            "300",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, _ = await proc.communicate()
        text = stdout.decode("utf-8", errors="ignore")
        lines = text.splitlines()
        hits: list[str] = []
        keywords = ("http", "https", "okhttp", "retrofit", "curl")
        host = (filter_host or "").lower()
        for line in lines:
            low = line.lower()
            if any(k in low for k in keywords):
                if host and host not in low:
                    continue
                hits.append(line[:500])
        return {
            "ok": True,
            "total_lines": len(lines),
            "matched_lines": len(hits),
            "samples": hits[:50],
        }
