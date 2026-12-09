# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from fastapi import FastAPI
from redis import exceptions
from redis.asyncio import Redis
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log


async def redis_connect(app: FastAPI, status: bool) -> Redis | None:
    """
    创建或关闭 Redis 连接。

    参数:
    - app (FastAPI): FastAPI 应用实例。
    - status (bool): True 创建连接，False 关闭连接。

    返回:
    - Redis | None: Redis 连接实例。
    """
    if not settings.REDIS_ENABLE:
        raise CustomException(
            msg="请先开启Redis连接",
            data="请启用 REDIS_ENABLE",
        )

    if status:
        try:
            rd = await Redis.from_url(
                url=settings.REDIS_URI,
                encoding="utf-8",
                decode_responses=True,
                health_check_interval=20,
                max_connections=settings.POOL_SIZE,
                socket_timeout=settings.POOL_TIMEOUT,
            )
            app.state.redis = rd
            if await rd.ping():  
                return rd
        except exceptions.AuthenticationError as e:
            log.error(f"❌ 数据库 Redis 认证失败: {e}")
            raise
        except exceptions.TimeoutError as e:
            log.error(f"❌ 数据库 Redis 连接超时: {e}")
            raise
        except exceptions.RedisError as e:
            log.error(f"❌ 数据库 Redis 连接错误: {e}")
            raise
    else:
        await app.state.redis.close()
        log.info("✅️ Redis连接已关闭")
    return None
