# -*- coding: utf-8 -*-
# @author: ntesterc

from __future__ import annotations

from typing import Any

from ..engine.step_runner import AppStepRunner
from .step_converter import recorder_row_to_runner_step


async def execute_recorder_step_on_device(
    *,
    platform: str,
    udid: str,
    package_name: str | None,
    recorder_row: dict[str, Any],
    runner: AppStepRunner | None = None,
) -> dict[str, Any]:
    runner_step = recorder_row_to_runner_step(recorder_row)
    if not runner_step:
        return {"ok": False, "message": "无法解析步骤", "steps": []}
    active_runner = runner or AppStepRunner()
    return await active_runner.run_steps(
        platform=platform,
        udid=udid,
        package_name=package_name,
        steps=[runner_step],
    )
