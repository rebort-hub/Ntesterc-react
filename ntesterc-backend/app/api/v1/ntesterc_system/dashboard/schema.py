# -*- coding: utf-8 -*-
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
from pydantic import BaseModel, Field


class ChartNameValueItem(BaseModel):
    """图表名称-数值项"""

    name: str = Field(..., description="名称")
    value: int = Field(..., description="数量")


class LoginStatisticsOutSchema(BaseModel):
    """登录统计数据"""

    osDistribution: list[ChartNameValueItem] = Field(default_factory=list, description="操作系统分布")
    browserDistribution: list[ChartNameValueItem] = Field(default_factory=list, description="浏览器分布")
    locationDistribution: list[ChartNameValueItem] = Field(default_factory=list, description="登录地点分布（与日志 login_location 一致）")


class LoginTrendOutSchema(BaseModel):
    """登录趋势数据"""

    dates: list[str] = Field(default_factory=list, description="日期列表")
    loginCounts: list[int] = Field(default_factory=list, description="每日登录次数")
    innerLoginCounts: list[int] = Field(default_factory=list, description="每日内网 IP 登录次数")


class OperationStatisticsOutSchema(BaseModel):
    """操作统计数据"""

    dates: list[str] = Field(default_factory=list, description="日期列表")
    typeDistribution: list[ChartNameValueItem] = Field(default_factory=list, description="操作类型分布")
    moduleDistribution: list[ChartNameValueItem] = Field(default_factory=list, description="模块分布")
    dailyTrend: list[int] = Field(default_factory=list, description="每日操作次数")
    dailyUserTrend: list[int] = Field(default_factory=list, description="每日操作人数")
