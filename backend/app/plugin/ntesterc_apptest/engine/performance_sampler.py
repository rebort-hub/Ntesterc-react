# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import asyncio
import re
from typing import Any


class PerformanceSampler:
    """APP 性能采样（Android ADB dumpsys）"""

    async def sample(
        self,
        *,
        platform: str,
        udid: str,
        package_name: str | None,
    ) -> dict[str, Any]:
        if platform != "android":
            return {"ok": False, "message": f"平台 {platform} 性能采样尚未实现"}
        if not package_name:
            return {"ok": False, "message": "请配置 package_name"}
        proc = await asyncio.create_subprocess_exec(
            "adb",
            "-s",
            udid,
            "shell",
            "dumpsys",
            "meminfo",
            package_name,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate()
        text = stdout.decode("utf-8", errors="ignore")
        if proc.returncode != 0:
            return {"ok": False, "message": stderr.decode("utf-8", errors="ignore") or "采样失败"}
        pss = self._parse_pss_kb(text)
        cpu_proc = await asyncio.create_subprocess_exec(
            "adb",
            "-s",
            udid,
            "shell",
            "top",
            "-n",
            "1",
            "-b",
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        cpu_out, _ = await cpu_proc.communicate()
        cpu_text = cpu_out.decode("utf-8", errors="ignore")
        cpu_pct = self._parse_cpu_percent(cpu_text, package_name)
        return {
            "ok": True,
            "package_name": package_name,
            "pss_kb": pss,
            "cpu_percent": cpu_pct,
            "raw_meminfo": text[-3000:],
        }

    @staticmethod
    def _parse_pss_kb(text: str) -> int | None:
        for line in text.splitlines():
            if "TOTAL" in line.upper():
                nums = re.findall(r"\d+", line)
                if nums:
                    return int(nums[0])
        return None

    @staticmethod
    def _parse_cpu_percent(top_text: str, package: str) -> float | None:
        short = package.split(".")[-1][:12]
        for line in top_text.splitlines():
            if package in line or short in line:
                parts = line.split()
                for p in parts:
                    if p.endswith("%"):
                        try:
                            return float(p.rstrip("%"))
                        except ValueError:
                            continue
        return None
