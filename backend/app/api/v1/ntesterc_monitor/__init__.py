# -*- coding: utf-8 -*-
# @author: ntesterc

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
