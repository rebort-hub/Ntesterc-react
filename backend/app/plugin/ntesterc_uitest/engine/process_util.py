# -*- coding: utf-8 -*-
"""终止 Playwright 子进程。"""
from __future__ import annotations

import os
import signal
import subprocess


def kill_process(pid: int) -> bool:
    if pid <= 0:
        return False
    try:
        if os.name == "nt":
            result = subprocess.run(
                ["taskkill", "/PID", str(pid), "/T", "/F"],
                capture_output=True,
                text=True,
            )
            return result.returncode == 0
        os.kill(pid, signal.SIGTERM)
        return True
    except (ProcessLookupError, PermissionError, OSError):
        try:
            if os.name != "nt":
                os.kill(pid, signal.SIGKILL)
                return True
        except (ProcessLookupError, PermissionError, OSError):
            return False
    return False
