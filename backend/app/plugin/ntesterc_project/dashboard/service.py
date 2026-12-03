# @author: ntesterc

from collections import defaultdict
from datetime import date, datetime, timedelta

from sqlalchemy import case, func, select
from sqlalchemy.orm import aliased

from app.api.v1.ntesterc_system.auth.schema import AuthSchema
from app.api.v1.ntesterc_system.user.model import UserModel

from ..defect.model import DefectModel
from ..project.model import ProjectModel
from ..test_case.model import TestCaseModel
from ..test_plan.model import TestPlanModel

from .schema import (
    ChartNameValueItem,
    DashboardActivitySchema,
    DashboardKpisSchema,
    DashboardPassTrendSchema,
    DashboardProjectRowSchema,
    DashboardTodoCountsSchema,
    DashboardTrendKpisSchema,
    ProjectDashboardOverviewSchema,
)

EXEC_LABELS = [
    ("passed", "通过"),
    ("failed", "失败"),
    ("blocked", "阻塞"),
    ("skipped", "跳过"),
    ("pending", "未执行"),
]

PRIORITY_LABELS = ["P0", "P1", "P2", "P3"]

DEFECT_STATUS_LABELS = [
    ("open", "打开"),
    ("confirmed", "已确认"),
    ("in_progress", "修复中"),
    ("fixed", "已解决"),
    ("closed", "已关闭"),
]

PENDING_DEFECT_STATUSES = ("open", "confirmed", "in_progress", "reopened")


def _start_of_day(value: datetime) -> datetime:
    return value.replace(hour=0, minute=0, second=0, microsecond=0)


def _calc_wow(current: float, previous: float) -> float:
    if not previous:
        return 100.0 if current else 0.0
    return ((current - previous) / previous) * 100


def _short_date(day_key: str) -> str:
    parts = day_key.split("-")
    if len(parts) >= 3:
        return f"{parts[1]}-{parts[2]}"
    return day_key


def _normalize_defect_status(raw: str | None) -> str:
    status = str(raw or "open")
    if status in {"verified", "fixed"}:
        return "fixed"
    if status == "reopened":
        return "open"
    return status


def _exec_key_expr():
    return case(
        (TestCaseModel.case_status == "approved", "passed"),
        (TestCaseModel.case_status == "deprecated", "skipped"),
        (TestCaseModel.case_status == "review", "blocked"),
        else_="pending",
    )


def _case_activity_time():
    return func.coalesce(TestCaseModel.updated_time, TestCaseModel.created_time)


class ProjectDashboardService:
    """项目工作台聚合统计服务。"""

    @classmethod
    def _not_deleted(cls, model: type) -> bool:
        return model.is_deleted.is_(False)

    @classmethod
    async def get_overview_service(cls, auth: AuthSchema, trend_days: int = 7) -> dict:
        trend_days = max(1, min(trend_days, 90))
        exec_key = _exec_key_expr()
        case_time = _case_activity_time()

        now = datetime.now()
        this_week_start = _start_of_day(now - timedelta(days=7))
        prev_week_start = _start_of_day(now - timedelta(days=14))

        case_kpi_stmt = select(
            func.count(TestCaseModel.id).label("total_cases"),
            func.sum(
                case(
                    (TestCaseModel.case_status.in_(("approved", "review")), 1),
                    else_=0,
                )
            ).label("reviewed_cases"),
            func.sum(case((exec_key == "passed", 1), else_=0)).label("passed"),
            func.sum(case((TestCaseModel.case_status == "approved", 1), else_=0)).label("approved"),
            func.sum(case((exec_key != "pending", 1), else_=0)).label("executed"),
            func.sum(
                case(
                    (
                        TestCaseModel.created_time >= this_week_start,
                        1,
                    ),
                    else_=0,
                )
            ).label("this_week_cases"),
            func.sum(
                case(
                    (
                        (TestCaseModel.created_time >= prev_week_start)
                        & (TestCaseModel.created_time < this_week_start),
                        1,
                    ),
                    else_=0,
                )
            ).label("prev_week_cases"),
            func.sum(
                case(
                    (
                        (TestCaseModel.case_status.in_(("approved", "review")))
                        & (case_time >= this_week_start),
                        1,
                    ),
                    else_=0,
                )
            ).label("this_week_reviewed"),
            func.sum(
                case(
                    (
                        (TestCaseModel.case_status.in_(("approved", "review")))
                        & (case_time >= prev_week_start)
                        & (case_time < this_week_start),
                        1,
                    ),
                    else_=0,
                )
            ).label("prev_week_reviewed"),
            func.sum(case((case_time >= this_week_start, 1), else_=0)).label("this_week_exec"),
            func.sum(
                case(
                    (
                        (case_time >= prev_week_start) & (case_time < this_week_start),
                        1,
                    ),
                    else_=0,
                )
            ).label("prev_week_exec"),
            func.sum(
                case(
                    (
                        (exec_key == "passed") & (case_time >= this_week_start),
                        1,
                    ),
                    else_=0,
                )
            ).label("this_week_passed"),
            func.sum(
                case(
                    (
                        (exec_key != "pending") & (case_time >= this_week_start),
                        1,
                    ),
                    else_=0,
                )
            ).label("this_week_executed"),
            func.sum(
                case(
                    (
                        (exec_key == "passed")
                        & (case_time >= prev_week_start)
                        & (case_time < this_week_start),
                        1,
                    ),
                    else_=0,
                )
            ).label("prev_week_passed"),
            func.sum(
                case(
                    (
                        (exec_key != "pending")
                        & (case_time >= prev_week_start)
                        & (case_time < this_week_start),
                        1,
                    ),
                    else_=0,
                )
            ).label("prev_week_executed"),
        ).where(cls._not_deleted(TestCaseModel))
        case_kpi = (await auth.db.execute(case_kpi_stmt)).one()

        defect_kpi_stmt = select(
            func.count(DefectModel.id).label("total_defects"),
            func.sum(
                case(
                    (DefectModel.created_time >= this_week_start, 1),
                    else_=0,
                )
            ).label("this_week_defects"),
            func.sum(
                case(
                    (
                        (DefectModel.created_time >= prev_week_start)
                        & (DefectModel.created_time < this_week_start),
                        1,
                    ),
                    else_=0,
                )
            ).label("prev_week_defects"),
        ).where(cls._not_deleted(DefectModel))
        defect_kpi = (await auth.db.execute(defect_kpi_stmt)).one()

        total_cases = int(case_kpi.total_cases or 0)
        reviewed_cases = int(case_kpi.reviewed_cases or 0)
        passed = int(case_kpi.passed or 0)
        executed = int(case_kpi.executed or 0)
        reviewed_approved = int(case_kpi.approved or 0)

        if executed > 0:
            pass_rate = (passed / executed) * 100
            exec_count = executed
        elif reviewed_approved and total_cases:
            pass_rate = (reviewed_approved / total_cases) * 100
            exec_count = total_cases
        else:
            pass_rate = 0.0
            exec_count = total_cases

        this_week_executed = int(case_kpi.this_week_executed or 0)
        prev_week_executed = int(case_kpi.prev_week_executed or 0)
        this_week_pass_rate = (
            (int(case_kpi.this_week_passed or 0) / this_week_executed) * 100
            if this_week_executed
            else 0.0
        )
        prev_week_pass_rate = (
            (int(case_kpi.prev_week_passed or 0) / prev_week_executed) * 100
            if prev_week_executed
            else 0.0
        )

        kpis = DashboardKpisSchema(
            total_cases=total_cases,
            reviewed_cases=reviewed_cases,
            exec_count=exec_count,
            pass_rate=round(pass_rate, 2),
            total_defects=int(defect_kpi.total_defects or 0),
            trends=DashboardTrendKpisSchema(
                cases=round(_calc_wow(float(case_kpi.this_week_cases or 0), float(case_kpi.prev_week_cases or 0)), 2),
                reviewed=round(
                    _calc_wow(float(case_kpi.this_week_reviewed or 0), float(case_kpi.prev_week_reviewed or 0)),
                    2,
                ),
                exec=round(_calc_wow(float(case_kpi.this_week_exec or 0), float(case_kpi.prev_week_exec or 0)), 2),
                pass_rate=round(_calc_wow(this_week_pass_rate, prev_week_pass_rate), 2),
                defects=round(
                    _calc_wow(float(defect_kpi.this_week_defects or 0), float(defect_kpi.prev_week_defects or 0)),
                    2,
                ),
            ),
        )

        exec_dist = await cls._exec_distribution(auth, exec_key)
        priority_dist = await cls._priority_distribution(auth)
        defect_dist = await cls._defect_distribution(auth)
        pass_trend = await cls._pass_trend(auth, exec_key, trend_days, pass_rate)
        project_rows = await cls._project_rows(auth, exec_key)
        todos = await cls._todo_counts(auth, exec_key)
        activities = await cls._recent_activities(auth)

        return ProjectDashboardOverviewSchema(
            kpis=kpis,
            exec_dist=exec_dist,
            priority_dist=priority_dist,
            defect_dist=defect_dist,
            pass_trend=pass_trend,
            project_rows=project_rows,
            todos=todos,
            activities=activities,
        ).model_dump(by_alias=True)

    @classmethod
    async def _exec_distribution(cls, auth: AuthSchema, exec_key) -> list[ChartNameValueItem]:
        stmt = (
            select(exec_key, func.count())
            .where(cls._not_deleted(TestCaseModel))
            .group_by(exec_key)
        )
        rows = (await auth.db.execute(stmt)).all()
        counter = {str(key): int(count) for key, count in rows}
        return [ChartNameValueItem(name=label, value=counter.get(key, 0)) for key, label in EXEC_LABELS]

    @classmethod
    async def _priority_distribution(cls, auth: AuthSchema) -> list[ChartNameValueItem]:
        priority_expr = func.upper(TestCaseModel.priority)
        stmt = (
            select(priority_expr, func.count())
            .where(cls._not_deleted(TestCaseModel))
            .group_by(priority_expr)
        )
        rows = (await auth.db.execute(stmt)).all()
        counter = {str(key or "P2").upper(): int(count) for key, count in rows}
        return [ChartNameValueItem(name=label, value=counter.get(label, 0)) for label in PRIORITY_LABELS]

    @classmethod
    async def _defect_distribution(cls, auth: AuthSchema) -> list[ChartNameValueItem]:
        stmt = select(DefectModel.defect_status, func.count()).where(cls._not_deleted(DefectModel)).group_by(
            DefectModel.defect_status
        )
        rows = (await auth.db.execute(stmt)).all()
        counter: dict[str, int] = defaultdict(int)
        for status, count in rows:
            counter[_normalize_defect_status(status)] += int(count)
        return [
            ChartNameValueItem(name=label, value=counter.get(key, 0)) for key, label in DEFECT_STATUS_LABELS
        ]

    @classmethod
    async def _pass_trend(
        cls,
        auth: AuthSchema,
        exec_key,
        trend_days: int,
        fallback_rate: float,
    ) -> DashboardPassTrendSchema:
        today = _start_of_day(datetime.now())
        start = today - timedelta(days=trend_days - 1)
        case_time = _case_activity_time()
        day_expr = func.date(case_time)

        stmt = (
            select(
                day_expr,
                func.sum(case((exec_key == "passed", 1), else_=0)).label("passed"),
                func.sum(case((exec_key != "pending", 1), else_=0)).label("executed"),
                func.count().label("total"),
            )
            .where(cls._not_deleted(TestCaseModel), case_time >= start)
            .group_by(day_expr)
            .order_by(day_expr)
        )
        rows = (await auth.db.execute(stmt)).all()
        bucket = {
            str(day): {
                "passed": int(passed or 0),
                "executed": int(executed or 0),
                "total": int(total or 0),
            }
            for day, passed, executed, total in rows
            if day
        }

        dates: list[str] = []
        rates: list[float] = []
        last_rate = fallback_rate
        for offset in range(trend_days - 1, -1, -1):
            day = today - timedelta(days=offset)
            day_key = day.strftime("%Y-%m-%d")
            dates.append(_short_date(day_key))
            stats = bucket.get(day_key)
            if not stats or not stats["total"]:
                rates.append(last_rate)
                continue
            executed = stats["executed"]
            passed = stats["passed"]
            rate = (passed / executed) * 100 if executed > 0 else (passed / stats["total"]) * 100
            last_rate = rate
            rates.append(round(rate, 2))

        return DashboardPassTrendSchema(dates=dates, rates=rates)

    @classmethod
    async def _project_rows(cls, auth: AuthSchema, exec_key) -> list[DashboardProjectRowSchema]:
        owner = aliased(UserModel)
        case_stats = (
            select(
                TestCaseModel.project_id.label("project_id"),
                func.count().label("case_count"),
                func.sum(case((exec_key != "pending", 1), else_=0)).label("executed"),
                func.sum(case((exec_key == "passed", 1), else_=0)).label("passed"),
                func.sum(case((TestCaseModel.case_status == "approved", 1), else_=0)).label("approved"),
            )
            .where(cls._not_deleted(TestCaseModel))
            .group_by(TestCaseModel.project_id)
            .subquery()
        )
        defect_stats = (
            select(
                DefectModel.project_id.label("project_id"),
                func.count().label("defect_count"),
            )
            .where(cls._not_deleted(DefectModel))
            .group_by(DefectModel.project_id)
            .subquery()
        )

        stmt = (
            select(
                ProjectModel.id,
                ProjectModel.name,
                ProjectModel.code,
                func.coalesce(case_stats.c.case_count, 0),
                func.coalesce(case_stats.c.executed, 0),
                func.coalesce(case_stats.c.passed, 0),
                func.coalesce(case_stats.c.approved, 0),
                func.coalesce(defect_stats.c.defect_count, 0),
                func.coalesce(owner.name, owner.username, "-"),
            )
            .outerjoin(case_stats, case_stats.c.project_id == ProjectModel.id)
            .outerjoin(defect_stats, defect_stats.c.project_id == ProjectModel.id)
            .outerjoin(owner, owner.id == ProjectModel.owner_id)
            .where(cls._not_deleted(ProjectModel))
            .order_by(ProjectModel.sort_order.asc(), ProjectModel.id.asc())
            .limit(8)
        )
        rows = (await auth.db.execute(stmt)).all()

        result: list[DashboardProjectRowSchema] = []
        for (
            project_id,
            name,
            code,
            case_count,
            executed,
            passed,
            approved,
            defect_count,
            owner_name,
        ) in rows:
            case_count = int(case_count or 0)
            executed = int(executed or 0)
            passed = int(passed or 0)
            approved = int(approved or 0)
            if executed > 0:
                row_pass_rate = (passed / executed) * 100
                row_exec_count = executed
            elif case_count:
                row_pass_rate = (approved / case_count) * 100
                row_exec_count = case_count
            else:
                row_pass_rate = 0.0
                row_exec_count = 0

            result.append(
                DashboardProjectRowSchema(
                    id=int(project_id),
                    name=str(name or code or f"项目 {project_id}"),
                    case_count=case_count,
                    exec_count=row_exec_count,
                    pass_rate=round(row_pass_rate, 2),
                    defect_count=int(defect_count or 0),
                    owner_name=str(owner_name or "-"),
                )
            )
        return result

    @classmethod
    async def _todo_counts(cls, auth: AuthSchema, exec_key) -> DashboardTodoCountsSchema:
        pending_review_stmt = select(func.count()).where(
            cls._not_deleted(TestCaseModel),
            TestCaseModel.case_status == "review",
        )
        unexecuted_stmt = select(func.count()).where(
            cls._not_deleted(TestCaseModel),
            exec_key == "pending",
        )
        pending_defect_stmt = select(func.count()).where(
            cls._not_deleted(DefectModel),
            DefectModel.defect_status.in_(PENDING_DEFECT_STATUSES),
        )

        today = date.today()
        soon = today + timedelta(days=7)
        expiring_plan_stmt = select(func.count()).where(
            cls._not_deleted(TestPlanModel),
            TestPlanModel.end_date.is_not(None),
            TestPlanModel.end_date >= today,
            TestPlanModel.end_date <= soon,
            TestPlanModel.plan_status.notin_(("archived", "completed")),
        )

        review = int((await auth.db.execute(pending_review_stmt)).scalar_one() or 0)
        pending = int((await auth.db.execute(unexecuted_stmt)).scalar_one() or 0)
        defect = int((await auth.db.execute(pending_defect_stmt)).scalar_one() or 0)
        plan = int((await auth.db.execute(expiring_plan_stmt)).scalar_one() or 0)

        return DashboardTodoCountsSchema(review=review, pending=pending, defect=defect, plan=plan)

    @classmethod
    async def _recent_activities(cls, auth: AuthSchema) -> list[DashboardActivitySchema]:
        owner = aliased(UserModel)

        case_stmt = (
            select(
                TestCaseModel.id,
                TestCaseModel.code,
                TestCaseModel.title,
                TestCaseModel.created_time,
                TestCaseModel.updated_time,
                func.coalesce(owner.name, owner.username, "系统用户"),
                owner.avatar,
            )
            .outerjoin(owner, owner.id == TestCaseModel.updated_id)
            .where(cls._not_deleted(TestCaseModel))
            .order_by(_case_activity_time().desc())
            .limit(8)
        )
        defect_stmt = (
            select(
                DefectModel.id,
                DefectModel.code,
                DefectModel.title,
                DefectModel.created_time,
                DefectModel.updated_time,
                func.coalesce(owner.name, owner.username, "系统用户"),
                owner.avatar,
            )
            .outerjoin(owner, owner.id == DefectModel.assignee_id)
            .where(cls._not_deleted(DefectModel))
            .order_by(func.coalesce(DefectModel.updated_time, DefectModel.created_time).desc())
            .limit(8)
        )
        plan_stmt = (
            select(
                TestPlanModel.id,
                TestPlanModel.code,
                TestPlanModel.name,
                TestPlanModel.created_time,
                TestPlanModel.updated_time,
                func.coalesce(owner.name, owner.username, "系统用户"),
                owner.avatar,
            )
            .outerjoin(owner, owner.id == TestPlanModel.owner_id)
            .where(cls._not_deleted(TestPlanModel))
            .order_by(func.coalesce(TestPlanModel.updated_time, TestPlanModel.created_time).desc())
            .limit(8)
        )

        activities: list[dict] = []

        for row in (await auth.db.execute(case_stmt)).all():
            case_id, code, title, created_time, updated_time, user_name, avatar = row
            time_value = updated_time or created_time
            if not time_value:
                continue
            is_create = not updated_time or updated_time == created_time
            activities.append(
                {
                    "id": f"case-{case_id}-{time_value.isoformat()}",
                    "user_name": user_name,
                    "avatar": avatar,
                    "action": f"{'创建了' if is_create else '更新了'}测试用例 {code or title}",
                    "module": "用例管理",
                    "time": time_value,
                }
            )

        for row in (await auth.db.execute(defect_stmt)).all():
            defect_id, code, title, created_time, updated_time, user_name, avatar = row
            time_value = updated_time or created_time
            if not time_value:
                continue
            is_create = not updated_time or updated_time == created_time
            activities.append(
                {
                    "id": f"defect-{defect_id}-{time_value.isoformat()}",
                    "user_name": user_name,
                    "avatar": avatar,
                    "action": f"{'创建了' if is_create else '更新了'}缺陷 {code or title}",
                    "module": "缺陷管理",
                    "time": time_value,
                }
            )

        for row in (await auth.db.execute(plan_stmt)).all():
            plan_id, code, name, created_time, updated_time, user_name, avatar = row
            time_value = updated_time or created_time
            if not time_value:
                continue
            activities.append(
                {
                    "id": f"plan-{plan_id}-{time_value.isoformat()}",
                    "user_name": user_name,
                    "avatar": avatar,
                    "action": f"更新了测试计划 {code or name}",
                    "module": "计划管理",
                    "time": time_value,
                }
            )

        activities.sort(key=lambda item: item["time"], reverse=True)
        result: list[DashboardActivitySchema] = []
        for item in activities[:8]:
            time_value: datetime = item["time"]
            time_text = time_value.strftime("%Y-%m-%d %H:%M")
            result.append(
                DashboardActivitySchema(
                    id=item["id"],
                    user_name=item["user_name"],
                    avatar=item["avatar"],
                    action=item["action"],
                    module=item["module"],
                    time=time_value.isoformat(),
                    time_label=time_text,
                )
            )
        return result
