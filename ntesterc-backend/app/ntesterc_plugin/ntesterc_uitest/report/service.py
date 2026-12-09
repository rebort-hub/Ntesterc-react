# -*- coding: utf-8 -*-
# @author: ntesterc

import json
from collections import defaultdict
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..job.model import UiJobModel
from .crud import UiReportCRUD
from .job_report import backfill_missing_job_reports
from .model import UiReportModel
from .schema import (
    UiReportCreateSchema,
    UiReportOutSchema,
    UiReportQueryParam,
    UiReportSummaryQueryParam,
    UiReportUpdateSchema,
)


class UiReportService:
    """测试报告服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return UiReportOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await UiReportCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="测试报告不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: UiReportQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        if search and search.project_id:
            pid = search.project_id[1] if isinstance(search.project_id, tuple) else search.project_id
            if pid:
                await backfill_missing_job_reports(auth.db, project_id=int(pid))

        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await UiReportCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=UiReportOutSchema,
        )
        result["items"] = [
            UiReportOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: UiReportCreateSchema) -> dict:

        obj = await UiReportCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建测试报告失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: UiReportUpdateSchema) -> dict:
        exist = await UiReportCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="测试报告不存在")
        obj = await UiReportCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新测试报告失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await UiReportCRUD(auth).delete_obj_crud(ids=ids)

    @staticmethod
    def _parse_json(text: str | None) -> dict[str, Any]:
        if not text:
            return {}
        try:
            parsed = json.loads(text)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}

    @classmethod
    async def get_summary_service(
        cls,
        auth: AuthSchema,
        search: UiReportSummaryQueryParam | None = None,
    ) -> dict[str, Any]:
        project_id = search.project_id if search else None
        if project_id is None:
            raise CustomException(msg="请指定项目")

        await backfill_missing_job_reports(auth.db, project_id=project_id)

        sql = select(UiReportModel).where(
            UiReportModel.project_id == project_id,
            UiReportModel.is_deleted == False,  # noqa: E712
        )
        if search and search.report_status:
            sql = sql.where(UiReportModel.report_status == search.report_status)
        if search and search.title:
            sql = sql.where(UiReportModel.title.like(f"%{search.title}%"))
        if search and search.created_time_start:
            sql = sql.where(UiReportModel.created_time >= search.created_time_start)
        if search and search.created_time_end:
            sql = sql.where(UiReportModel.created_time <= search.created_time_end)

        result = await auth.db.execute(sql.order_by(UiReportModel.created_time.desc()))
        rows = list(result.scalars().all())

        passed = sum(1 for row in rows if row.report_status == "passed")
        failed = sum(1 for row in rows if row.report_status == "failed")
        draft = sum(1 for row in rows if row.report_status == "draft")
        total = len(rows)
        finished = passed + failed
        pass_rate = round(passed / finished * 100, 1) if finished else 0.0

        today = datetime.now().date()
        day_keys = [(today - timedelta(days=i)) for i in range(6, -1, -1)]
        day_labels = [d.strftime("%m-%d") for d in day_keys]
        daily_passed: dict[str, int] = defaultdict(int)
        daily_failed: dict[str, int] = defaultdict(int)
        daily_total: dict[str, int] = defaultdict(int)
        for row in rows:
            if not row.created_time:
                continue
            key = row.created_time.strftime("%m-%d")
            if key not in day_labels:
                continue
            daily_total[key] += 1
            if row.report_status == "passed":
                daily_passed[key] += 1
            elif row.report_status == "failed":
                daily_failed[key] += 1

        status_dist = [
            {"name": "通过", "value": passed},
            {"name": "失败", "value": failed},
            {"name": "草稿", "value": draft},
        ]

        fail_counter: dict[str, int] = defaultdict(int)
        for row in rows:
            if row.report_status != "failed":
                continue
            fail_counter[row.title or f"报告#{row.id}"] += 1
        fail_top = [
            {"name": name, "count": count}
            for name, count in sorted(fail_counter.items(), key=lambda item: item[1], reverse=True)[:5]
        ]

        job_ids = [row.job_id for row in rows if row.job_id]
        job_map: dict[int, UiJobModel] = {}
        if job_ids:
            job_sql = select(UiJobModel).where(
                UiJobModel.id.in_(job_ids),
                UiJobModel.is_deleted == False,  # noqa: E712
            )
            job_result = await auth.db.execute(job_sql)
            job_map = {job.id: job for job in job_result.scalars().all()}

        recent_reports = []
        for row in rows[:20]:
            item = cls._out(row)
            job = job_map.get(row.job_id) if row.job_id else None
            if job:
                runtime = cls._parse_json(job.runtime_json)
                item["stepCount"] = len(runtime.get("steps") or [])
                item["failSteps"] = sum(
                    1 for step in (runtime.get("steps") or []) if isinstance(step, dict) and int(step.get("status", 1)) == 0
                )
            recent_reports.append(item)

        return {
            "stats": {
                "total": total,
                "passed": passed,
                "failed": failed,
                "draft": draft,
                "passRate": pass_rate,
            },
            "trendDaily": {
                "dates": day_labels,
                "passed": [daily_passed.get(label, 0) for label in day_labels],
                "failed": [daily_failed.get(label, 0) for label in day_labels],
                "total": [daily_total.get(label, 0) for label in day_labels],
            },
            "statusDist": status_dist,
            "failTop": fail_top,
            "recentReports": recent_reports,
        }
