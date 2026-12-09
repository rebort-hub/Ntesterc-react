# -*- coding: utf-8 -*-
"""云真机扩展能力：截屏、应用、Shell、ADB、性能、Logcat（经推流节点）。"""

from __future__ import annotations

import asyncio
import json
import re
import uuid
from pathlib import Path
from typing import Any, Callable, Awaitable

from app.ntesterc_config.ntesterc_path_conf import BASE_DIR

from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..device.model import AppDeviceModel
from .control_ops import get_session, user_brief
from .node_tunnel_manager import agent_node_manager, parse_device_extra
from .schema import DeviceControlBody, LaunchAppBody

SCREENSHOT_KEY_PREFIX = "app_auto:device:screenshot:"
APP_LIST_KEY_PREFIX = "app_auto:device:app_list:"
INSTALL_KEY_PREFIX = "app_auto:device:install:"
INSTALL_FILE_PREFIX = "app_auto:device:install_file:"
SHELL_KEY_PREFIX = "app_auto:device:shell:"
ADB_KEY_PREFIX = "app_auto:device:adb:"
PERF_KEY_PREFIX = "app_auto:device:perf:"
LOGCAT_KEY_PREFIX = "app_auto:device:logcat:"
LOGCAT_LINES_PREFIX = "app_auto:device:logcat_lines:"


async def _load_device(db: AsyncSession, device_id: int) -> AppDeviceModel:
    result = await db.execute(
        select(AppDeviceModel).where(
            AppDeviceModel.id == device_id,
            AppDeviceModel.is_deleted == False,  # noqa: E712
        )
    )
    row = result.scalar_one_or_none()
    if not row:
        raise CustomException(msg="设备不存在", status_code=404)
    if row.connection_status == "offline":
        raise CustomException(msg="设备离线", status_code=400)
    return row


async def _assert_control_session(redis: Redis, device_id: int, auth: AuthSchema) -> None:
    session = await get_session(redis, device_id)
    if not session:
        raise CustomException(msg="请先获取云真机会话", status_code=400)
    if session.get("mode") != "control":
        raise CustomException(msg="当前会话不可操作", status_code=400)
    user = user_brief(auth)
    owner_id = str(session.get("ownerId") or "")
    if owner_id and owner_id != str(user.get("id")):
        raise CustomException(msg="无权操作该设备", status_code=403)


def _assert_agent_online(row: AppDeviceModel) -> int:
    agent_host_id = parse_device_extra(row).get("agentHostId")
    if not agent_host_id or not agent_node_manager.is_node_online(int(agent_host_id)):
        raise CustomException(msg="推流节点离线，请确认 Agent 在线后重试", status_code=400)
    return int(agent_host_id)


async def _wait_redis_value(
    redis: Redis,
    key: str,
    *,
    timeout_s: float = 8.0,
    poll_s: float = 0.35,
) -> dict[str, Any] | list[Any] | str | None:
    loops = max(1, int(timeout_s / poll_s))
    for _ in range(loops):
        raw = await redis.get(key)
        if raw:
            if isinstance(raw, bytes):
                raw = raw.decode("utf-8")
            try:
                return json.loads(raw)
            except json.JSONDecodeError:
                return raw
        await asyncio.sleep(poll_s)
    return None


async def _dispatch_and_wait(
    row: AppDeviceModel,
    redis: Redis,
    result_key: str,
    dispatch: Callable[[AppDeviceModel], Awaitable[bool]],
    *,
    timeout_s: float = 8.0,
) -> dict[str, Any]:
    await redis.delete(result_key)
    _assert_agent_online(row)
    sent = await dispatch(row)
    if not sent:
        raise CustomException(msg="指令下发失败", status_code=500)
    data = await _wait_redis_value(redis, result_key, timeout_s=timeout_s)
    if not data:
        raise CustomException(msg="操作超时，请稍后重试", status_code=504)
    if isinstance(data, dict) and data.get("error"):
        raise CustomException(msg=str(data.get("error")), status_code=400)
    return data if isinstance(data, dict) else {"data": data}


def screenshot_redis_key(device_id: int) -> str:
    return f"{SCREENSHOT_KEY_PREFIX}{device_id}"


def app_list_redis_key(device_id: int) -> str:
    return f"{APP_LIST_KEY_PREFIX}{device_id}"


def install_redis_key(device_id: int, request_id: str) -> str:
    return f"{INSTALL_KEY_PREFIX}{device_id}:{request_id}"


def shell_redis_key(device_id: int, request_id: str) -> str:
    return f"{SHELL_KEY_PREFIX}{device_id}:{request_id}"


def adb_redis_key(device_id: int, request_id: str) -> str:
    return f"{ADB_KEY_PREFIX}{device_id}:{request_id}"


def perf_redis_key(device_id: int, request_id: str) -> str:
    return f"{PERF_KEY_PREFIX}{device_id}:{request_id}"


def logcat_state_key(device_id: int) -> str:
    return f"{LOGCAT_KEY_PREFIX}{device_id}"


def logcat_lines_key(device_id: int) -> str:
    return f"{LOGCAT_LINES_PREFIX}{device_id}"


async def request_screenshot(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    auth: AuthSchema,
) -> dict[str, Any]:
    await _assert_control_session(redis, device_id, auth)
    row = await _load_device(db, device_id)
    key = screenshot_redis_key(device_id)
    data = await _dispatch_and_wait(
        row,
        redis,
        key,
        agent_node_manager.dispatch_screenshot,
    )
    if not data.get("image"):
        raise CustomException(msg="截屏失败", status_code=400)
    return data


async def save_screenshot(redis: Redis, device_id: int, image_b64: str, fmt: str = "jpeg", error: str = "") -> None:
    key = screenshot_redis_key(device_id)
    payload = {"image": image_b64, "format": fmt}
    if error:
        payload["error"] = error
    await redis.set(key, json.dumps(payload), ex=120)


async def request_app_list(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    auth: AuthSchema,
) -> list[dict[str, Any]]:
    await _assert_control_session(redis, device_id, auth)
    row = await _load_device(db, device_id)
    key = app_list_redis_key(device_id)
    data = await _dispatch_and_wait(
        row,
        redis,
        key,
        agent_node_manager.dispatch_list_apps,
    )
    return data.get("apps") or []


async def save_app_list(redis: Redis, device_id: int, apps: list[dict[str, Any]]) -> None:
    key = app_list_redis_key(device_id)
    await redis.set(key, json.dumps({"apps": apps}), ex=120)


async def launch_app(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    body: LaunchAppBody,
    auth: AuthSchema,
) -> dict[str, Any]:
    from .control_ops import send_control

    control = DeviceControlBody(action="launch_app", package=body.package_name.strip())
    return await send_control(db, redis, device_id, control, auth)


def _install_staging_dir() -> Path:
    staging = BASE_DIR / "temp" / "app_install"
    staging.mkdir(parents=True, exist_ok=True)
    return staging


def _sanitize_install_filename(filename: str) -> str:
    name = re.sub(r"[^\w.\-]", "_", (filename or "app.apk").strip())[:120]
    return name or "app.apk"


async def stage_install_payload(
    redis: Redis,
    *,
    request_id: str,
    device_id: int,
    filename: str,
    content: bytes,
) -> Path:
    safe_name = _sanitize_install_filename(filename)
    path = _install_staging_dir() / f"{request_id}_{safe_name}"
    path.write_bytes(content)
    meta = {"path": str(path), "deviceId": device_id, "filename": safe_name}
    await redis.set(f"{INSTALL_FILE_PREFIX}{request_id}", json.dumps(meta), ex=600)
    return path


async def load_install_payload_meta(redis: Redis, request_id: str) -> tuple[Path, dict[str, Any]]:
    raw = await redis.get(f"{INSTALL_FILE_PREFIX}{request_id}")
    if not raw:
        raise CustomException(msg="安装包已过期或不存在", status_code=404)
    meta = json.loads(raw)
    path = Path(str(meta.get("path") or ""))
    if not path.is_file():
        raise CustomException(msg="安装包文件不存在", status_code=404)
    return path, meta


async def cleanup_install_payload(redis: Redis, request_id: str) -> None:
    raw = await redis.get(f"{INSTALL_FILE_PREFIX}{request_id}")
    if raw:
        try:
            meta = json.loads(raw)
            path = Path(str(meta.get("path") or ""))
            if path.is_file():
                path.unlink(missing_ok=True)
        except (json.JSONDecodeError, OSError, TypeError):
            pass
    await redis.delete(f"{INSTALL_FILE_PREFIX}{request_id}")


async def install_app(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    auth: AuthSchema,
    *,
    filename: str,
    content: bytes,
) -> dict[str, Any]:
    await _assert_control_session(redis, device_id, auth)
    row = await _load_device(db, device_id)
    request_id = uuid.uuid4().hex
    key = install_redis_key(device_id, request_id)
    await stage_install_payload(
        redis,
        request_id=request_id,
        device_id=device_id,
        filename=filename,
        content=content,
    )

    async def _dispatch(device: AppDeviceModel) -> bool:
        return await agent_node_manager.dispatch_install_app(
            device,
            request_id=request_id,
            filename=filename,
        )

    try:
        data = await _dispatch_and_wait(row, redis, key, _dispatch, timeout_s=180.0)
        return data
    finally:
        await cleanup_install_payload(redis, request_id)


async def save_install_result(
    redis: Redis,
    device_id: int,
    request_id: str,
    result: dict[str, Any],
) -> None:
    key = install_redis_key(device_id, request_id)
    await redis.set(key, json.dumps(result), ex=180)


async def exec_shell(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    auth: AuthSchema,
    *,
    command: str,
    timeout_ms: int = 15000,
) -> dict[str, Any]:
    await _assert_control_session(redis, device_id, auth)
    row = await _load_device(db, device_id)
    request_id = uuid.uuid4().hex
    key = shell_redis_key(device_id, request_id)
    cmd = command.strip()
    if not cmd:
        raise CustomException(msg="命令不能为空", status_code=400)

    async def _dispatch(device: AppDeviceModel) -> bool:
        return await agent_node_manager.dispatch_shell_exec(
            device,
            request_id=request_id,
            command=cmd,
            timeout_ms=timeout_ms,
        )

    return await _dispatch_and_wait(
        row,
        redis,
        key,
        _dispatch,
        timeout_s=max(8.0, timeout_ms / 1000 + 2),
    )


async def save_shell_result(
    redis: Redis,
    device_id: int,
    request_id: str,
    result: dict[str, Any],
) -> None:
    key = shell_redis_key(device_id, request_id)
    await redis.set(key, json.dumps(result), ex=120)


async def exec_adb(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    auth: AuthSchema,
    *,
    args: list[str],
    timeout_ms: int = 15000,
) -> dict[str, Any]:
    await _assert_control_session(redis, device_id, auth)
    row = await _load_device(db, device_id)
    if row.platform != "android":
        raise CustomException(msg="ADB 调试仅支持 Android 设备", status_code=400)
    cleaned = [str(a).strip() for a in args if str(a).strip()]
    if not cleaned:
        raise CustomException(msg="ADB 参数不能为空", status_code=400)
    request_id = uuid.uuid4().hex
    key = adb_redis_key(device_id, request_id)

    async def _dispatch(device: AppDeviceModel) -> bool:
        return await agent_node_manager.dispatch_adb_exec(
            device,
            request_id=request_id,
            args=cleaned,
            timeout_ms=timeout_ms,
        )

    return await _dispatch_and_wait(
        row,
        redis,
        key,
        _dispatch,
        timeout_s=max(8.0, timeout_ms / 1000 + 2),
    )


async def save_adb_result(
    redis: Redis,
    device_id: int,
    request_id: str,
    result: dict[str, Any],
) -> None:
    key = adb_redis_key(device_id, request_id)
    await redis.set(key, json.dumps(result), ex=120)


async def sample_performance(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    auth: AuthSchema,
    *,
    package_name: str | None = None,
) -> dict[str, Any]:
    await _assert_control_session(redis, device_id, auth)
    row = await _load_device(db, device_id)
    request_id = uuid.uuid4().hex
    key = perf_redis_key(device_id, request_id)

    async def _dispatch(device: AppDeviceModel) -> bool:
        return await agent_node_manager.dispatch_perf_sample(
            device,
            request_id=request_id,
            package_name=(package_name or "").strip(),
        )

    return await _dispatch_and_wait(row, redis, key, _dispatch)


async def save_perf_result(
    redis: Redis,
    device_id: int,
    request_id: str,
    result: dict[str, Any],
) -> None:
    key = perf_redis_key(device_id, request_id)
    await redis.set(key, json.dumps(result), ex=120)


async def start_logcat(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    auth: AuthSchema,
) -> dict[str, Any]:
    await _assert_control_session(redis, device_id, auth)
    row = await _load_device(db, device_id)
    if row.platform != "android":
        raise CustomException(msg="Logcat 仅支持 Android 设备", status_code=400)
    await redis.delete(logcat_lines_key(device_id))
    key = logcat_state_key(device_id)

    async def _dispatch(device: AppDeviceModel) -> bool:
        return await agent_node_manager.dispatch_logcat_start(device)

    data = await _dispatch_and_wait(row, redis, key, _dispatch)
    return {"running": True, **data}


async def stop_logcat(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    auth: AuthSchema,
) -> dict[str, Any]:
    await _assert_control_session(redis, device_id, auth)
    row = await _load_device(db, device_id)
    await redis.delete(logcat_state_key(device_id))
    sent = await agent_node_manager.dispatch_logcat_stop(row)
    return {"running": False, "stopped": sent}


async def fetch_logcat_lines(redis: Redis, device_id: int, *, offset: int = 0) -> dict[str, Any]:
    key = logcat_lines_key(device_id)
    raw = await redis.get(key)
    lines: list[str] = []
    if raw:
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        try:
            lines = json.loads(raw)
        except json.JSONDecodeError:
            lines = []
    if offset < 0:
        offset = 0
    if offset > len(lines):
        offset = len(lines)
    return {"lines": lines[offset:], "total": len(lines), "offset": offset}


async def append_logcat_lines(redis: Redis, device_id: int, new_lines: list[str]) -> None:
    if not new_lines:
        return
    key = logcat_lines_key(device_id)
    raw = await redis.get(key)
    lines: list[str] = []
    if raw:
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        try:
            lines = json.loads(raw)
        except json.JSONDecodeError:
            lines = []
    lines.extend(new_lines)
    if len(lines) > 5000:
        lines = lines[-5000:]
    await redis.set(key, json.dumps(lines), ex=3600)


async def save_logcat_state(redis: Redis, device_id: int, state: dict[str, Any]) -> None:
    key = logcat_state_key(device_id)
    await redis.set(key, json.dumps(state), ex=120)
