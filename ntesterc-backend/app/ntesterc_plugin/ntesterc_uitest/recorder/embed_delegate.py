# -*- coding: utf-8 -*-
"""Agent 嵌入式录制任务此动作由Redis协助"""

from __future__ import annotations

import json
from typing import Any

from redis.asyncio import Redis

EMBED_AGENT_KEY_PREFIX = "ui_recorder:embed:agent:"
EMBED_AGENT_ACTIVE_PREFIX = "ui_recorder:embed:active:"
POINTER_AGENT_QUEUE_PREFIX = "ui_recorder:pointer:agent:"
DEBUG_RESULT_PREFIX = "ui_recorder:debug:result:"


def _agent_key(agent_id: int) -> str:
    return f"{EMBED_AGENT_KEY_PREFIX}{agent_id}"


def _active_key(session_key: str) -> str:
    return f"{EMBED_AGENT_ACTIVE_PREFIX}{session_key}"


async def assign_agent_embed_task(
    redis: Redis,
    *,
    agent_id: int,
    session_key: str,
    recorder_token: str,
    url: str,
    command: str = "start",
    headless: bool = False,
    ttl_seconds: int = 3600,
) -> None:
    payload = {
        "sessionKey": session_key,
        "recorderToken": recorder_token,
        "url": url,
        "command": command,
        "headless": headless,
    }
    await redis.set(_agent_key(agent_id), json.dumps(payload, ensure_ascii=False), ex=ttl_seconds)
    await redis.set(
        _active_key(session_key),
        json.dumps({"agentId": agent_id, "command": command}, ensure_ascii=False),
        ex=ttl_seconds,
    )


async def pop_agent_embed_task(redis: Redis, agent_id: int) -> dict[str, Any] | None:
    raw = await redis.get(_agent_key(agent_id))
    if not raw:
        return None
    if isinstance(raw, bytes):
        raw = raw.decode("utf-8")
    try:
        return json.loads(raw)
    except json.JSONDecodeError:
        return None


async def clear_agent_embed_task(redis: Redis, agent_id: int, session_key: str | None = None) -> None:
    await redis.delete(_agent_key(agent_id))
    if session_key:
        await redis.delete(_active_key(session_key))


def _pointer_queue_key(agent_id: int) -> str:
    return f"{POINTER_AGENT_QUEUE_PREFIX}{agent_id}"


async def enqueue_agent_pointer(
    redis: Redis,
    *,
    agent_id: int,
    session_key: str,
    action: str,
    x: float,
    y: float,
    viewport_width: float | None = None,
    viewport_height: float | None = None,
    ttl_seconds: int = 120,
) -> None:
    payload = {
        "sessionKey": session_key,
        "action": action,
        "x": x,
        "y": y,
        "viewportWidth": viewport_width,
        "viewportHeight": viewport_height,
    }
    key = _pointer_queue_key(agent_id)
    await redis.rpush(key, json.dumps(payload, ensure_ascii=False))
    await redis.expire(key, ttl_seconds)


async def drain_agent_pointer_queue(redis: Redis, agent_id: int, limit: int = 20) -> list[dict[str, Any]]:
    key = _pointer_queue_key(agent_id)
    out: list[dict[str, Any]] = []
    for _ in range(limit):
        raw = await redis.lpop(key)
        if not raw:
            break
        if isinstance(raw, bytes):
            raw = raw.decode("utf-8")
        try:
            item = json.loads(raw)
            if isinstance(item, dict):
                out.append(item)
        except json.JSONDecodeError:
            continue
    return out


async def enqueue_agent_debug_step(
    redis: Redis,
    *,
    agent_id: int,
    session_key: str,
    step: dict[str, Any],
    request_id: str,
    ttl_seconds: int = 120,
) -> None:
    payload = {
        "sessionKey": session_key,
        "action": "execute_step",
        "requestId": request_id,
        "step": step,
    }
    key = _pointer_queue_key(agent_id)
    await redis.rpush(key, json.dumps(payload, ensure_ascii=False))
    await redis.expire(key, ttl_seconds)


def _debug_result_key(request_id: str) -> str:
    return f"{DEBUG_RESULT_PREFIX}{request_id}"


async def store_debug_result(redis: Redis, request_id: str, result: dict[str, Any], ttl_seconds: int = 120) -> None:
    await redis.set(_debug_result_key(request_id), json.dumps(result, ensure_ascii=False), ex=ttl_seconds)


async def wait_debug_result(redis: Redis, request_id: str, *, timeout_seconds: int = 90) -> dict[str, Any] | None:
    import asyncio

    key = _debug_result_key(request_id)
    for _ in range(max(1, timeout_seconds)):
        raw = await redis.get(key)
        if raw:
            await redis.delete(key)
            if isinstance(raw, bytes):
                raw = raw.decode("utf-8")
            try:
                data = json.loads(raw)
                return data if isinstance(data, dict) else None
            except json.JSONDecodeError:
                return None
        await asyncio.sleep(1)
    return None


async def set_agent_embed_command(
    redis: Redis,
    agent_id: int,
    session_key: str,
    recorder_token: str,
    command: str,
    url: str = "",
) -> None:
    await assign_agent_embed_task(
        redis,
        agent_id=agent_id,
        session_key=session_key,
        recorder_token=recorder_token,
        url=url,
        command=command,
    )
