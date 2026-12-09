# -*- coding: utf-8 -*-
# @author: ntesterc
"""按执行引擎调度步骤运行（含本机 ADB / Agent Shell 构造）。"""

from __future__ import annotations

from collections.abc import Awaitable, Callable
from typing import Any

from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..agent.device_cloud_ops import exec_shell
from ..agent.node_tunnel_manager import agent_node_manager, parse_device_extra as parse_agent_extra
from ..device.model import AppDeviceModel
from .appium_step_runner import AppiumStepRunner
from .execution_engines import AppExecutionEngine, engine_label
from .hypium_step_runner import HypiumStepRunner
from .shell_hooks import make_hdc_shell_hook
from .step_runner import AppStepRunner

StepCallback = Callable[[int, int, dict[str, Any]], Awaitable[None]]
ShellHook = Callable[..., Awaitable[dict[str, Any]]]


def device_uses_agent_tunnel(device: AppDeviceModel) -> bool:
    agent_host = parse_agent_extra(device).get("agentHostId")
    if not agent_host:
        return False
    try:
        return agent_node_manager.is_node_online(int(agent_host))
    except (TypeError, ValueError):
        return False


def _shell_result_from_agent(data: dict[str, Any]) -> dict[str, Any]:
    exit_code = int(data.get("exitCode") if data.get("exitCode") is not None else data.get("exit_code") or 0)
    stdout = str(data.get("stdout") or "")
    stderr = str(data.get("stderr") or "")
    err = data.get("error")
    ok = exit_code == 0 and not err
    return {"ok": ok, "stdout": stdout, "stderr": stderr, "exit_code": exit_code, "error": err}


async def build_step_runner_for_device(
    *,
    auth: AuthSchema,
    db: AsyncSession,
    redis: Redis | None,
    device: AppDeviceModel,
) -> AppStepRunner:
    if not device_uses_agent_tunnel(device):
        return AppStepRunner()

    async def agent_shell(*args: str) -> dict[str, Any]:
        cmd = " ".join(str(a) for a in args if str(a).strip())
        if not cmd:
            return {"ok": False, "stdout": "", "stderr": "empty command", "exit_code": 1}
        if redis is None:
            return {"ok": False, "stdout": "", "stderr": "redis unavailable", "exit_code": 1}
        data = await exec_shell(
            db,
            redis,
            device.id,
            auth,
            command=cmd,
            timeout_ms=25000,
        )
        return _shell_result_from_agent(data if isinstance(data, dict) else {})

    return AppStepRunner(shell_hook=agent_shell)


async def dump_ui_tree_for_device(
    *,
    auth: AuthSchema,
    db: AsyncSession,
    redis: Redis | None,
    device: AppDeviceModel,
) -> str:
    runner = await build_step_runner_for_device(auth=auth, db=db, redis=redis, device=device)
    return await runner.dump_ui_tree(device.udid)


async def run_steps_with_engine(
    engine: AppExecutionEngine,
    *,
    auth: AuthSchema,
    redis: Redis | None,
    device: Any,
    app_row: Any,
    platform: str,
    udid: str,
    package_name: str | None,
    steps: list[dict[str, Any]],
    on_step: StepCallback | None = None,
) -> dict[str, Any]:
    if engine == AppExecutionEngine.ADB:
        if platform != "android":
            raise CustomException(msg="ADB 引擎仅支持 Android，请选用 Appium 或 HDC")
        runner = await build_step_runner_for_device(auth=auth, db=auth.db, redis=redis, device=device)
        return await runner.run_steps(
            platform=platform,
            udid=udid,
            package_name=package_name,
            steps=steps,
            on_step=on_step,
        )

    if engine == AppExecutionEngine.HDC:
        if platform != "harmonyos":
            raise CustomException(msg="HDC 引擎仅支持鸿蒙平台")
        runner = AppStepRunner(shell_hook=make_hdc_shell_hook(udid), platform_scope="harmonyos")
        return await runner.run_steps(
            platform=platform,
            udid=udid,
            package_name=package_name,
            steps=steps,
            on_step=on_step,
        )

    if engine == AppExecutionEngine.APPIUM:
        runner = AppiumStepRunner(device=device, package_name=package_name)
        return await runner.run_steps(
            platform=platform,
            udid=udid,
            package_name=package_name,
            steps=steps,
            on_step=on_step,
        )

    if engine == AppExecutionEngine.HYPIUM:
        runner = HypiumStepRunner(device=device, package_name=package_name)
        return await runner.run_steps(
            platform=platform,
            udid=udid,
            package_name=package_name,
            steps=steps,
            on_step=on_step,
        )

    raise CustomException(msg=f"未知执行引擎: {engine_label(engine)}")
