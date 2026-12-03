# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

import asyncio
from collections.abc import Awaitable, Callable
from typing import Any


ShellHook = Callable[..., Awaitable[dict[str, Any]]]


def make_hdc_shell_hook(udid: str) -> ShellHook:
    """本机 HDC shell 钩子。"""

    async def hdc_shell(*args: str) -> dict[str, Any]:
        proc = await asyncio.create_subprocess_exec(
            "hdc",
            "-t",
            udid,
            "shell",
            *args,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.PIPE,
        )
        stdout, stderr = await proc.communicate()
        out = stdout.decode("utf-8", errors="ignore")
        err = stderr.decode("utf-8", errors="ignore")
        if proc.returncode != 0:
            return {"ok": False, "stdout": out, "stderr": err, "exit_code": proc.returncode}
        return {"ok": True, "stdout": out, "stderr": err, "exit_code": proc.returncode}

    return hdc_shell
