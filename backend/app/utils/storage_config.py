# -*- coding: utf-8 -*-
# @author: ntesterc

import json

from redis.asyncio.client import Redis

from app.common.enums import RedisInitKeyConfig
from app.core.redis_crud import RedisCURD


class StorageConfigProvider:
    """从 Redis 系统参数缓存读取上传/存储配置"""

    def __init__(self, redis: Redis) -> None:
        self.redis = redis

    async def _get_value(self, key: str) -> str | None:
        redis_key = f"{RedisInitKeyConfig.SYSTEM_CONFIG.key}:{key}"
        raw = await RedisCURD(self.redis).get(redis_key)
        if not raw:
            return None
        try:
            data = json.loads(raw)
            return data.get("config_value")
        except (json.JSONDecodeError, TypeError):
            return None

    async def get(self, key: str, default: str = "") -> str:
        value = await self._get_value(key)
        return value if value is not None else default

    async def get_int(self, key: str, default: int = 0) -> int:
        value = await self._get_value(key)
        if value is None:
            return default
        try:
            return int(value)
        except ValueError:
            return default

    async def get_bool(self, key: str, default: bool = False) -> bool:
        value = await self._get_value(key)
        if value is None:
            return default
        return value.lower() in ("true", "1", "yes")

    async def get_list(self, key: str) -> list[str]:
        value = await self._get_value(key)
        if not value:
            return []
        return [item.strip().lower() for item in value.split(",") if item.strip()]
