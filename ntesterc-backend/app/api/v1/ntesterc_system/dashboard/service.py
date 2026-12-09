# -*- coding: utf-8 -*-
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''

from collections import defaultdict
from datetime import datetime, timedelta
from sqlalchemy import and_, func, select
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.api.v1.ntesterc_system.log.model import OperationLogModel
from .schema import (
    ChartNameValueItem,
    LoginStatisticsOutSchema,
    LoginTrendOutSchema,
    OperationStatisticsOutSchema,
)

LOGIN_LOG_TYPE = 1
OPERATION_LOG_TYPE = 2

METHOD_TYPE_NAMES = {
    "GET": "查询",
    "POST": "新增",
    "DELETE": "删除",
    "PUT": "修改",
    "PATCH": "修改",
}


def _seven_day_range() -> tuple[datetime, datetime, list[str]]:
    """近 7 天日期范围与日期列表。"""
    today = datetime.now().replace(hour=23, minute=59, second=59, microsecond=999999)
    start = (today - timedelta(days=6)).replace(hour=0, minute=0, second=0, microsecond=0)
    dates = [(start + timedelta(days=i)).strftime("%Y-%m-%d") for i in range(7)]
    return start, today, dates


def _login_base_filter():
    return and_(
        OperationLogModel.is_deleted.is_(False),
        OperationLogModel.type == LOGIN_LOG_TYPE,
        OperationLogModel.response_code == 200,
    )


def _operation_base_filter(start: datetime, end: datetime):
    return and_(
        OperationLogModel.is_deleted.is_(False),
        OperationLogModel.type == OPERATION_LOG_TYPE,
        OperationLogModel.created_time >= start,
        OperationLogModel.created_time <= end,
    )


class DashboardService:
    """工作台统计服务。"""

    @classmethod
    async def _group_count(
        cls,
        auth: AuthSchema,
        column,
        base_filter,
        *,
        top_n: int | None = None,
    ) -> list[ChartNameValueItem]:
        stmt = (
            select(column, func.count(OperationLogModel.id))
            .where(base_filter, column.is_not(None), column != "")
            .group_by(column)
            .order_by(func.count(OperationLogModel.id).desc())
        )
        if top_n:
            stmt = stmt.limit(top_n)

        result = await auth.db.execute(stmt)
        return [
            ChartNameValueItem(name=str(name), value=int(count))
            for name, count in result.all()
            if name
        ]

    @classmethod
    async def get_login_statistics_service(cls, auth: AuthSchema) -> dict:
        base_filter = _login_base_filter()
        os_distribution = await cls._group_count(
            auth, OperationLogModel.request_os, base_filter
        )
        browser_distribution = await cls._group_count(
            auth, OperationLogModel.request_browser, base_filter
        )
        location_distribution = await cls._group_count(
            auth,
            OperationLogModel.login_location,
            base_filter,
            top_n=10,
        )

        return LoginStatisticsOutSchema(
            osDistribution=os_distribution,
            browserDistribution=browser_distribution,
            locationDistribution=location_distribution,
        ).model_dump()

    @classmethod
    async def get_login_trend_service(cls, auth: AuthSchema) -> dict:
        start, end, dates = _seven_day_range()
        day_expr = func.date(OperationLogModel.created_time)

        stmt = (
            select(day_expr, func.count(OperationLogModel.id))
            .where(_login_base_filter(), OperationLogModel.created_time.between(start, end))
            .group_by(day_expr)
            .order_by(day_expr)
        )
        rows = (await auth.db.execute(stmt)).all()
        count_by_day = {str(day): int(count) for day, count in rows if day}

        inner_stmt = (
            select(day_expr, func.count(OperationLogModel.id))
            .where(
                _login_base_filter(),
                OperationLogModel.created_time.between(start, end),
                OperationLogModel.login_location.like("%内网%"),
            )
            .group_by(day_expr)
            .order_by(day_expr)
        )
        inner_rows = (await auth.db.execute(inner_stmt)).all()
        inner_by_day = {str(day): int(count) for day, count in inner_rows if day}

        return LoginTrendOutSchema(
            dates=dates,
            loginCounts=[count_by_day.get(day, 0) for day in dates],
            innerLoginCounts=[inner_by_day.get(day, 0) for day in dates],
        ).model_dump()

    @classmethod
    async def get_operation_statistics_service(cls, auth: AuthSchema) -> dict:
        start, end, dates = _seven_day_range()
        base_filter = _operation_base_filter(start, end)

        stmt = (
            select(OperationLogModel.request_method, func.count(OperationLogModel.id))
            .where(base_filter)
            .group_by(OperationLogModel.request_method)
        )
        type_rows = (await auth.db.execute(stmt)).all()
        type_counter: dict[str, int] = defaultdict(int)
        for method, count in type_rows:
            label = METHOD_TYPE_NAMES.get(str(method or "").upper(), "其他")
            type_counter[label] += int(count)
        type_distribution = [
            ChartNameValueItem(name=name, value=value)
            for name, value in sorted(type_counter.items(), key=lambda item: item[1], reverse=True)
        ]

        module_distribution = await cls._group_count(
            auth,
            OperationLogModel.description,
            base_filter,
            top_n=10,
        )

        day_expr = func.date(OperationLogModel.created_time)
        trend_stmt = (
            select(day_expr, func.count(OperationLogModel.id))
            .where(base_filter)
            .group_by(day_expr)
            .order_by(day_expr)
        )
        trend_rows = (await auth.db.execute(trend_stmt)).all()
        daily_trend_map = {str(day): int(count) for day, count in trend_rows if day}

        user_stmt = (
            select(day_expr, func.count(func.distinct(OperationLogModel.created_id)))
            .where(base_filter, OperationLogModel.created_id.is_not(None))
            .group_by(day_expr)
            .order_by(day_expr)
        )
        user_rows = (await auth.db.execute(user_stmt)).all()
        daily_user_map = {str(day): int(count) for day, count in user_rows if day}

        return OperationStatisticsOutSchema(
            dates=dates,
            typeDistribution=type_distribution,
            moduleDistribution=module_distribution,
            dailyTrend=[daily_trend_map.get(day, 0) for day in dates],
            dailyUserTrend=[daily_user_map.get(day, 0) for day in dates],
        ).model_dump()
