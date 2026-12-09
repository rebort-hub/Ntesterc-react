# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from fastapi import APIRouter
from app.api.v1.ntesterc_auth.controller import AuthRouter
from app.ntesterc_common.ntesterc_response import ResponseSchema as ResponseSchema
from .dashboard.controller import DashboardRouter
from .dept.controller import DeptRouter
from .dict.controller import DictRouter
from .log.controller import LogRouter
from .menu.controller import MenuRouter
from .notice.controller import NoticeRouter
from .params.controller import ParamsRouter
from .position.controller import PositionRouter
from .role.controller import RoleRouter
from .user.controller import UserRouter

system_router = APIRouter(prefix="/system")


system_router.include_router(AuthRouter)
system_router.include_router(DashboardRouter)
system_router.include_router(DeptRouter)
system_router.include_router(DictRouter)
system_router.include_router(LogRouter)
system_router.include_router(MenuRouter)
system_router.include_router(NoticeRouter)
system_router.include_router(ParamsRouter)
system_router.include_router(PositionRouter)
system_router.include_router(RoleRouter)
system_router.include_router(UserRouter)
