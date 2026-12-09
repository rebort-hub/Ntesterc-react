# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import json
from redis.asyncio.client import Redis
from app.ntesterc_common.ntesterc_enums import RedisInitKeyConfig
from app.integrations.redis import RedisCURD


class StorageConfigProvider:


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
