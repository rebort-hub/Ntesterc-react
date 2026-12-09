# -*- coding: utf-8 -*-
# @author: ntesterc
"""APP 设备推流节点服务（配对、注册、设备同步、拉流调度）。"""

from __future__ import annotations

import base64
import json
import secrets
from datetime import datetime, timedelta
from typing import Any

from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.requests import Request

from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..device.model import AppDeviceModel
from .model import AppDeviceAgentModel
from .node_tunnel_manager import agent_node_manager, dump_device_extra, parse_device_extra
from .schema import AgentHeartbeatBody, AgentRegisterBody, DiscoveredDeviceItem

PAIR_KEY_PREFIX = "app_auto:agent:pair:"
HEARTBEAT_TIMEOUT_SECONDS = 90
STREAM_NODE_EXE = "AppStreamNode.exe"


class AppAgentService:
    @staticmethod
    def _pair_redis_key(token: str) -> str:
        return f"{PAIR_KEY_PREFIX}{token}"

    @staticmethod
    def _fmt_dt(dt: datetime) -> str:
        return dt.strftime("%Y-%m-%d %H:%M:%S")

    @staticmethod
    def _parse_json(text: str | None) -> dict[str, Any]:
        if not text:
            return {}
        try:
            parsed = json.loads(text)
            return parsed if isinstance(parsed, dict) else {}
        except (json.JSONDecodeError, TypeError):
            return {}

    @staticmethod
    def _map_platform(platform: str) -> str:
        p = (platform or "android").strip().lower()
        if p == "harmony":
            return "harmonyos"
        return p

    @classmethod
    async def _lookup_device_for_sync(
        cls,
        db: AsyncSession,
        project_id: int,
        udid: str,
        code: str,
    ) -> AppDeviceModel | None:
        """按 udid / code 查找设备；含软删记录，便于删除后由节点再次上报时恢复。"""
        for match_udid in (True, False):
            sql = (
                select(AppDeviceModel)
                .where(
                    AppDeviceModel.project_id == project_id,
                    AppDeviceModel.udid == udid if match_udid else AppDeviceModel.code == code,
                )
                .order_by(AppDeviceModel.is_deleted.asc(), AppDeviceModel.id.desc())
            )
            result = await db.execute(sql)
            row = result.scalars().first()
            if row:
                return row
        return None

    @classmethod
    def _reactivate_device_row(cls, row: AppDeviceModel) -> None:
        if not row.is_deleted:
            return
        row.is_deleted = False
        row.deleted_time = None
        row.deleted_id = None

    @classmethod
    async def create_pairing_token(
        cls,
        redis: Redis,
        *,
        project_id: int,
        group_id: int | None,
        ttl_seconds: int,
        creator_id: int | None,
        creator_name: str = "",
    ) -> dict[str, Any]:
        if not project_id:
            raise CustomException(msg="projectId 不能为空", status_code=400)
        token = secrets.token_urlsafe(24)
        expires_at = datetime.now() + timedelta(seconds=ttl_seconds)
        payload = {
            "projectId": project_id,
            "groupId": group_id,
            "creatorId": creator_id,
            "creatorName": creator_name,
            "expiresAt": expires_at.isoformat(),
        }
        return {
            "pairToken": token,
            "ttlSeconds": ttl_seconds,
            "expiresAt": cls._fmt_dt(expires_at),
            "_payload": payload,
            "_token": token,
        }

    @staticmethod
    def normalize_agent_server_url(url: str) -> str:
        """规范化节点接入地址，补全协议与 /api/v1 前缀。"""
        value = (url or "").strip().rstrip("/")
        if not value:
            return ""
        if not value.startswith(("http://", "https://")):
            value = f"http://{value}"
        root = (settings.ROOT_PATH or "/api/v1").rstrip("/")
        if not value.endswith(root):
            value = f"{value}{root}"
        return value

    @staticmethod
    async def resolve_agent_server_url(request: Request) -> str:
        """设备节点应连接的平台 API 根地址。"""
        proto = (request.headers.get("x-forwarded-proto") or request.url.scheme or "http").split(",")[
            0
        ].strip()
        host = (
            request.headers.get("x-forwarded-host") or request.headers.get("host") or ""
        ).split(",")[0].strip()
        origin = f"{proto}://{host}".rstrip("/") if host else str(request.base_url).rstrip("/")
        return AppAgentService.normalize_agent_server_url(origin)

    @staticmethod
    def build_pair_payload(*, server_url: str, pair_token: str) -> dict[str, Any]:
        payload = {
            "v": 1,
            "server": server_url.rstrip("/"),
            "token": pair_token,
        }
        raw = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        pair_payload = base64.urlsafe_b64encode(raw).decode("ascii").rstrip("=")
        return {
            "serverUrl": payload["server"],
            "pairToken": pair_token,
            "pairPayload": pair_payload,
            "qrContent": f"ntester-agent://pair?p={pair_payload}",
        }

    @classmethod
    async def save_pairing_token(
        cls,
        redis: Redis,
        token: str,
        payload: dict[str, Any],
        ttl_seconds: int,
        *,
        server_url: str = "",
    ) -> dict[str, Any]:
        key = cls._pair_redis_key(token)
        await redis.set(key, json.dumps(payload), ex=ttl_seconds)
        result: dict[str, Any] = {
            "pairToken": token,
            "ttlSeconds": ttl_seconds,
            "expiresAt": payload.get("expiresAt", ""),
        }
        if server_url:
            result.update(cls.build_pair_payload(server_url=server_url, pair_token=token))
            payload = result["pairPayload"]
            result["windowsPairCmd"] = f'{STREAM_NODE_EXE} --pair-payload {payload}'
            result["linuxPairCmd"] = f'./AppStreamNode --pair-payload {payload}'
            result["macPairCmd"] = f'./AppStreamNode --pair-payload {payload}'
        return result

    @classmethod
    async def _load_pairing_payload(cls, redis: Redis, pair_token: str) -> dict[str, Any]:
        raw = await redis.get(cls._pair_redis_key(pair_token.strip()))
        if not raw:
            raise CustomException(msg="配对码无效或已过期", status_code=400)
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        return json.loads(raw)

    @classmethod
    async def register_agent(
        cls,
        db: AsyncSession,
        redis: Redis,
        body: AgentRegisterBody,
    ) -> dict[str, Any]:
        payload = await cls._load_pairing_payload(redis, body.pair_token)
        project_id = payload.get("projectId")
        if not project_id:
            raise CustomException(msg="配对码缺少 projectId，请重新生成", status_code=400)

        agent_token = secrets.token_urlsafe(32)
        agent_code = f"AG-{secrets.token_hex(4).upper()}"
        now = datetime.now()
        metrics = {
            "groupId": payload.get("groupId"),
            "registeredAt": cls._fmt_dt(now),
            "lastHeartbeatAt": cls._fmt_dt(now),
            "source": "local_agent",
            "creatorId": payload.get("creatorId"),
        }
        agent = AppDeviceAgentModel(
            name=body.name.strip(),
            host_name=body.host_name or "",
            agent_status="online",
            os_name=body.os_name or "",
            agent_version=body.agent_version or "1.0.0",
            agent_token=agent_token,
            agent_code=agent_code,
            capabilities_json=json.dumps(body.capabilities or {}, ensure_ascii=False),
            metrics_json=json.dumps(metrics, ensure_ascii=False),
            project_id=int(project_id),
            description=f"project_id={project_id}",
        )
        db.add(agent)
        await db.flush()
        await redis.delete(cls._pair_redis_key(body.pair_token.strip()))
        return {
            "id": str(agent.id),
            "agentCode": agent_code,
            "name": agent.name,
            "hostName": agent.host_name,
            "status": agent.agent_status,
            "agentToken": agent_token,
            "serverTime": cls._fmt_dt(now),
        }

    @classmethod
    def _device_brief(cls, row: AppDeviceModel) -> dict[str, Any]:
        extra = parse_device_extra(row)
        return {
            "id": str(row.id),
            "udid": row.udid,
            "name": row.name,
            "platform": row.platform,
            "status": row.connection_status,
            "agentHostId": extra.get("agentHostId"),
            "streamMode": extra.get("streamMode", "scrcpy"),
        }

    @classmethod
    async def _sync_devices(
        cls,
        db: AsyncSession,
        agent: AppDeviceAgentModel,
        devices: list[DiscoveredDeviceItem],
    ) -> list[dict[str, Any]]:
        if not agent.project_id:
            raise CustomException(msg="Agent 未绑定项目，无法同步设备", status_code=400)

        agent_id = int(agent.id)
        project_id = int(agent.project_id)
        seen_udids: set[str] = set()
        synced: list[dict[str, Any]] = []
        now = datetime.now()

        for item in devices:
            udid = item.udid.strip()
            if not udid:
                continue
            seen_udids.add(udid)
            platform = cls._map_platform(item.platform)
            code = f"{platform}_{udid}"[:64]

            row = await cls._lookup_device_for_sync(db, project_id, udid, code)

            extra = parse_device_extra(row) if row else {}
            extra.update(
                {
                    "agentHostId": agent_id,
                    "agentHostName": agent.host_name or agent.name,
                    "lastHeartbeatAt": cls._fmt_dt(now),
                    "streamMode": item.stream_mode or extra.get("streamMode") or "scrcpy",
                    "model": item.model or extra.get("model") or "",
                    "manufacturer": item.manufacturer or extra.get("manufacturer") or "",
                    "connection": item.connection or extra.get("connection") or "",
                }
            )
            display_name = item.name.strip() or f"{platform}-{udid[:8]}"
            device_info = dict(row.device_info) if row and isinstance(row.device_info, dict) else {}
            if item.resolution:
                device_info["display"] = item.resolution
                device_info["resolution"] = item.resolution
            if item.stream_mode:
                device_info["streamMode"] = item.stream_mode
            elif extra.get("streamMode"):
                device_info["streamMode"] = extra["streamMode"]
            if item.model:
                device_info["model"] = item.model
            if item.manufacturer:
                device_info["manufacturer"] = item.manufacturer

            if row:
                cls._reactivate_device_row(row)
                keep_name = row.name and not row.name.startswith(platform) and not row.name.startswith(
                    item.platform
                )
                row.name = row.name if keep_name else display_name
                row.platform = platform
                row.os_version = item.os_version or row.os_version
                row.host = item.ip or row.host or "127.0.0.1"
                row.connection_status = "online"
                row.device_kind = "emulator" if item.is_emulator else (row.device_kind or "real")
                row.brand = item.manufacturer or row.brand
                row.device_name = item.name.strip() or row.device_name
                row.device_info = device_info or row.device_info
                row.extra_config = dump_device_extra(extra)
                row.last_seen_at = now
                if row.code != code:
                    # 保持 code 唯一；若冲突则保留原 code
                    conflict = await db.execute(
                        select(AppDeviceModel).where(
                            AppDeviceModel.project_id == project_id,
                            AppDeviceModel.code == code,
                            AppDeviceModel.id != row.id,
                            AppDeviceModel.is_deleted == False,  # noqa: E712
                        )
                    )
                    if conflict.scalar_one_or_none() is None:
                        row.code = code
            else:
                row = AppDeviceModel(
                    project_id=project_id,
                    name=display_name,
                    code=code,
                    platform=platform,
                    device_kind="emulator" if item.is_emulator else "real",
                    udid=udid,
                    device_name=item.name.strip() or None,
                    host=item.ip or "127.0.0.1",
                    os_version=item.os_version or None,
                    brand=item.manufacturer or None,
                    device_info=device_info or None,
                    connection_status="online",
                    last_seen_at=now,
                    extra_config=dump_device_extra(extra),
                    device_status="active",
                )
                db.add(row)
            await db.flush()
            synced.append(cls._device_brief(row))

        bound_sql = select(AppDeviceModel).where(
            AppDeviceModel.project_id == project_id,
            AppDeviceModel.is_deleted == False,  # noqa: E712
        )
        bound_result = await db.execute(bound_sql)
        for row in bound_result.scalars().all():
            extra = parse_device_extra(row)
            if extra.get("agentHostId") != agent_id:
                continue
            if row.udid not in seen_udids and row.connection_status == "online":
                extra["lastHeartbeatAt"] = cls._fmt_dt(now)
                row.connection_status = "offline"
                row.extra_config = dump_device_extra(extra)
        await db.flush()
        return synced

    @classmethod
    async def _touch_agent(
        cls,
        agent: AppDeviceAgentModel,
        *,
        status: str,
        metrics: dict[str, Any] | None = None,
        extra_patch: dict[str, Any] | None = None,
    ) -> dict[str, Any]:
        now = datetime.now()
        stored = cls._parse_json(agent.metrics_json)
        stored["lastHeartbeatAt"] = cls._fmt_dt(now)
        if metrics:
            stored["metrics"] = metrics
        if extra_patch:
            stored.update(extra_patch)
        agent.agent_status = "busy" if status == "busy" else ("offline" if status == "offline" else "online")
        agent.metrics_json = json.dumps(stored, ensure_ascii=False)
        return stored

    @classmethod
    async def sync_from_node(
        cls,
        db: AsyncSession,
        redis: Redis,
        agent: AppDeviceAgentModel,
        body: AgentHeartbeatBody,
    ) -> dict[str, Any]:
        await cls._touch_agent(
            agent, status=body.status, metrics=body.metrics, extra_patch={"nodeConnected": True}
        )
        synced = await cls._sync_devices(db, agent, body.devices)
        await db.flush()
        return {"syncedDevices": synced}

    @classmethod
    async def heartbeat(
        cls,
        db: AsyncSession,
        redis: Redis,
        agent: AppDeviceAgentModel,
        body: AgentHeartbeatBody,
    ) -> dict[str, Any]:
        metrics = await cls._touch_agent(agent, status=body.status, metrics=body.metrics)
        synced = await cls._sync_devices(db, agent, body.devices)
        await db.flush()
        return {
            "agentId": str(agent.id),
            "status": agent.agent_status,
            "lastHeartbeatAt": metrics.get("lastHeartbeatAt"),
            "syncedDevices": synced,
        }

    @classmethod
    async def agent_offline(cls, db: AsyncSession, agent: AppDeviceAgentModel) -> None:
        agent_id = int(agent.id)
        await cls._touch_agent(agent, status="offline")
        result = await db.execute(
            select(AppDeviceModel).where(AppDeviceModel.is_deleted == False)  # noqa: E712
        )
        now = datetime.now()
        for row in result.scalars().all():
            extra = parse_device_extra(row)
            if extra.get("agentHostId") == agent_id and row.connection_status == "online":
                extra["lastHeartbeatAt"] = cls._fmt_dt(now)
                row.connection_status = "offline"
                row.extra_config = dump_device_extra(extra)
        await db.flush()

    @classmethod
    async def list_agents(cls, db: AsyncSession) -> list[dict[str, Any]]:
        result = await db.execute(
            select(AppDeviceAgentModel)
            .where(AppDeviceAgentModel.is_deleted == False)  # noqa: E712
            .order_by(AppDeviceAgentModel.id.desc())
        )
        rows = result.scalars().all()
        devices_result = await db.execute(
            select(AppDeviceModel).where(AppDeviceModel.is_deleted == False)  # noqa: E712
        )
        all_devices = list(devices_result.scalars().all())
        out: list[dict[str, Any]] = []
        for row in rows:
            metrics = cls._parse_json(row.metrics_json)
            caps = cls._parse_json(row.capabilities_json)
            device_count = sum(
                1
                for d in all_devices
                if parse_device_extra(d).get("agentHostId") == int(row.id)
            )
            out.append(
                {
                    "id": str(row.id),
                    "name": row.name,
                    "hostName": row.host_name,
                    "status": row.agent_status,
                    "osName": row.os_name,
                    "agentVersion": row.agent_version,
                    "projectId": row.project_id,
                    "deviceCount": device_count,
                    "lastHeartbeatAt": metrics.get("lastHeartbeatAt", ""),
                    "capabilities": caps,
                }
            )
        return out

    @classmethod
    async def sweep_stale_agents(cls, db: AsyncSession) -> int:
        cutoff = datetime.now() - timedelta(seconds=HEARTBEAT_TIMEOUT_SECONDS)
        result = await db.execute(
            select(AppDeviceAgentModel).where(
                AppDeviceAgentModel.is_deleted == False,  # noqa: E712
                AppDeviceAgentModel.agent_status.in_(["online", "idle", "busy"]),
            )
        )
        count = 0
        for row in result.scalars().all():
            metrics = cls._parse_json(row.metrics_json)
            last = metrics.get("lastHeartbeatAt") or ""
            if not last:
                continue
            try:
                dt = datetime.strptime(last, "%Y-%m-%d %H:%M:%S")
            except ValueError:
                continue
            if dt < cutoff:
                await cls.agent_offline(db, row)
                count += 1
        return count

    @classmethod
    async def delete_agent(cls, db: AsyncSession, agent_id: int) -> None:
        result = await db.execute(
            select(AppDeviceAgentModel).where(
                AppDeviceAgentModel.id == agent_id,
                AppDeviceAgentModel.is_deleted == False,  # noqa: E712
            )
        )
        row = result.scalar_one_or_none()
        if not row:
            raise CustomException(msg="Agent 不存在", status_code=404)
        agent_id_int = int(row.id)
        await agent_node_manager.disconnect_agent(agent_id_int)
        devices = await db.execute(
            select(AppDeviceModel).where(AppDeviceModel.is_deleted == False)  # noqa: E712
        )
        now = datetime.now()
        for device in devices.scalars().all():
            extra = parse_device_extra(device)
            if extra.get("agentHostId") != agent_id_int:
                continue
            extra.pop("agentHostId", None)
            extra.pop("agentHostName", None)
            extra["lastHeartbeatAt"] = cls._fmt_dt(now)
            device.connection_status = "offline"
            device.extra_config = dump_device_extra(extra)
        row.is_deleted = True
        row.deleted_time = now
        row.agent_status = "offline"
        await db.flush()

    @classmethod
    async def resolve_agent_by_token(
        cls, db: AsyncSession, token: str
    ) -> AppDeviceAgentModel | None:
        token = (token or "").strip()
        if not token:
            return None
        result = await db.execute(
            select(AppDeviceAgentModel).where(
                AppDeviceAgentModel.agent_token == token,
                AppDeviceAgentModel.is_deleted == False,  # noqa: E712
            )
        )
        return result.scalar_one_or_none()
