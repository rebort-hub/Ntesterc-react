# -*- coding: utf-8 -*-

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
