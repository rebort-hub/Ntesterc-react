# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from fastapi import APIRouter
from app.api.v1.ntesterc_system.file.controller import FileRouter
from .cache.controller import CacheRouter
from .online.controller import OnlineRouter
from .resource.controller import ResourceRouter
from .server.controller import ServerRouter

monitor_router = APIRouter(prefix="/monitor")

monitor_router.include_router(CacheRouter)
monitor_router.include_router(OnlineRouter)
monitor_router.include_router(ResourceRouter)
monitor_router.include_router(FileRouter)
monitor_router.include_router(ServerRouter)
