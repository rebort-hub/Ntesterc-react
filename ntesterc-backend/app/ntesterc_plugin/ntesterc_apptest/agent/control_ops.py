# -*- coding: utf-8 -*-
"""云真机控制：会话锁与指令下发（推流节点 WebSocket）。"""

from __future__ import annotations

import json
from datetime import datetime, timedelta
from typing import Any

from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..device.model import AppDeviceModel
from .node_tunnel_manager import agent_node_manager, device_resolution, parse_device_extra
from .schema import DeviceControlBody, SessionAcquireBody

SESSION_KEY_PREFIX = "app_auto:device:session:"
SESSION_DEFAULT_TTL = 1800


def session_redis_key(device_id: int) -> str:
    return f"{SESSION_KEY_PREFIX}{device_id}"


def user_brief(auth: AuthSchema) -> dict[str, Any]:
    if auth.user:
        return {
            "id": auth.user.id,
            "username": getattr(auth.user, "username", "") or "",
            "name": getattr(auth.user, "name", "") or "",
        }
    return {}


def fmt_dt(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d %H:%M:%S")


async def acquire_session(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    body: SessionAcquireBody,
    auth: AuthSchema,
    *,
    device_brief_fn,
) -> dict[str, Any]:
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
        raise CustomException(msg="设备离线，无法连接", status_code=400)
    key = session_redis_key(device_id)
    raw = await redis.get(key)
    user = user_brief(auth)
    if raw:
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        session = json.loads(raw)
        owner_id = str(session.get("ownerId") or "")
        if owner_id and owner_id != str(user.get("id")):
            raise CustomException(
                msg=f"设备正在被 {session.get('ownerName') or '其他用户'} 使用中",
                status_code=400,
            )
    ttl = body.ttl_seconds or SESSION_DEFAULT_TTL
    session = {
        "deviceId": device_id,
        "ownerId": user.get("id"),
        "ownerName": user.get("username") or user.get("name") or "",
        "mode": body.mode,
        "acquiredAt": fmt_dt(datetime.now()),
        "expiresAt": (datetime.now() + timedelta(seconds=ttl)).isoformat(),
    }
    await redis.set(key, json.dumps(session), ex=ttl)
    if body.mode == "control":
        row.connection_status = "busy"
        await db.flush()
    return {"session": session, "device": device_brief_fn(row)}


async def release_session(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    auth: AuthSchema,
) -> None:
    key = session_redis_key(device_id)
    raw = await redis.get(key)
    user = user_brief(auth)
    if raw:
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        session = json.loads(raw)
        owner_id = str(session.get("ownerId") or "")
        if owner_id and owner_id != str(user.get("id")):
            raise CustomException(msg="无权释放该设备会话", status_code=403)
    await redis.delete(key)
    result = await db.execute(
        select(AppDeviceModel).where(
            AppDeviceModel.id == device_id,
            AppDeviceModel.is_deleted == False,  # noqa: E712
        )
    )
    row = result.scalar_one_or_none()
    if row and row.connection_status == "busy":
        row.connection_status = "online"
        await db.flush()


async def get_session(redis: Redis, device_id: int) -> dict[str, Any] | None:
    key = session_redis_key(device_id)
    raw = await redis.get(key)
    if not raw:
        return None
    if isinstance(raw, bytes):
        raw = raw.decode("utf-8")
    return json.loads(raw)


def _parse_device_resolution(resolution: str) -> tuple[int, int]:
    if not resolution:
        return 1080, 1920
    parts = resolution.lower().replace(" ", "").split("x")
    if len(parts) != 2:
        return 1080, 1920
    try:
        w, h = int(parts[0]), int(parts[1])
        if w > 0 and h > 0:
            return w, h
    except ValueError:
        pass
    return 1080, 1920


def _scale_relative_coord(value: int | None, dimension: int) -> int:
    if value is None:
        return 0
    return max(0, min(dimension, round(value / 10000 * dimension)))


def resolve_group_control_body(body: DeviceControlBody, row: AppDeviceModel) -> DeviceControlBody:
    if not body.relative or body.action not in ("tap", "swipe"):
        return body
    w, h = _parse_device_resolution(device_resolution(row))
    if body.action == "tap":
        return body.model_copy(
            update={
                "relative": False,
                "x": _scale_relative_coord(body.x, w),
                "y": _scale_relative_coord(body.y, h),
            }
        )
    return body.model_copy(
        update={
            "relative": False,
            "x": _scale_relative_coord(body.x, w),
            "y": _scale_relative_coord(body.y, h),
            "x2": _scale_relative_coord(body.x2, w),
            "y2": _scale_relative_coord(body.y2, h),
        }
    )


def _build_control_command(body: DeviceControlBody, auth: AuthSchema) -> dict[str, Any]:
    user = user_brief(auth)
    return {
        "action": body.action,
        "x": body.x,
        "y": body.y,
        "x2": body.x2,
        "y2": body.y2,
        "duration": body.duration,
        "text": body.text,
        "keyCode": body.key_code,
        "orientation": body.orientation,
        "direction": body.direction,
        "package": body.package,
        "issuedAt": fmt_dt(datetime.now()),
        "issuer": user.get("username") or "",
    }


async def _dispatch_control(row: AppDeviceModel, body: DeviceControlBody, auth: AuthSchema) -> dict[str, Any]:
    cmd = _build_control_command(body, auth)
    agent_host_id = parse_device_extra(row).get("agentHostId")
    if not agent_host_id or not agent_node_manager.is_node_online(int(agent_host_id)):
        raise CustomException(msg="推流节点离线，无法下发操作", status_code=400)
    sent = await agent_node_manager.dispatch_control(row, cmd)
    if not sent:
        raise CustomException(msg="操作指令下发失败", status_code=500)
    return {"deviceId": row.id, "action": body.action, "via": "node"}


async def send_control(
    db: AsyncSession,
    redis: Redis,
    device_id: int,
    body: DeviceControlBody,
    auth: AuthSchema,
) -> dict[str, Any]:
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

    user = user_brief(auth)
    session = await get_session(redis, device_id)
    if not session:
        raise CustomException(msg="请先获取云真机会话", status_code=400)
    if session.get("mode") != "control":
        raise CustomException(msg="当前会话不可操作", status_code=400)
    owner_id = str(session.get("ownerId") or "")
    if owner_id and owner_id != str(user.get("id")):
        raise CustomException(msg="无权操作该设备", status_code=403)

    return await _dispatch_control(row, body, auth)


async def broadcast_group_control(
    db: AsyncSession,
    device_ids: list[int],
    body: DeviceControlBody,
    auth: AuthSchema,
) -> dict[str, Any]:
    results: list[dict[str, Any]] = []
    for device_id in device_ids:
        try:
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
            resolved = resolve_group_control_body(body, row)
            payload = await _dispatch_control(row, resolved, auth)
            results.append({"deviceId": device_id, "ok": True, **payload})
        except CustomException as exc:
            results.append({"deviceId": device_id, "ok": False, "error": exc.msg})
        except Exception as exc:
            results.append({"deviceId": device_id, "ok": False, "error": str(exc)})
    success = sum(1 for item in results if item.get("ok"))
    return {"total": len(device_ids), "success": success, "results": results}
