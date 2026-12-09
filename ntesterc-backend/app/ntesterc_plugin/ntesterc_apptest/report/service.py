# -*- coding: utf-8 -*-
# @author: ntesterc

import json
from html import escape
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..execution.crud import AppExecutionCRUD
from ..execution.schema import AppExecutionOutSchema, AppExecutionQueryParam
from .crud import AppReportCRUD
from .execution_report import backfill_missing_execution_reports, ensure_execution_report
from .schema import (
    AppReportCreateSchema,
    AppReportGenerateSchema,
    AppReportOutSchema,
    AppReportQueryParam,
    AppReportUpdateSchema,
)


class AppReportService:
    """测试报告服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return AppReportOutSchema.model_validate(obj).model_dump()

    @classmethod
    def _step_rows_html(cls, summary: dict) -> str:
        result = summary.get("result") if isinstance(summary.get("result"), dict) else {}
        steps = result.get("steps") if isinstance(result.get("steps"), list) else []
        if not steps:
            return "<p>无步骤明细</p>"
        rows: list[str] = []
        for step in steps:
            if not isinstance(step, dict):
                continue
            idx = int(step.get("index", 0)) + 1
            action = escape(
                str(step.get("name") or step.get("label") or step.get("action") or "—")
            )
            ok = bool(step.get("ok"))
            status = "通过" if ok else "失败"
            status_cls = "pass" if ok else "fail"
            detail = escape(str(step.get("detail") or step.get("error") or "—"))
            rows.append(
                f"<tr class='{status_cls}'><td>{idx}</td><td>{action}</td>"
                f"<td class='status-{status_cls}'>{status}</td><td>{detail}</td></tr>"
            )
        return (
            "<table><thead><tr><th>#</th><th>动作</th><th>结果</th><th>说明</th></tr></thead>"
            f"<tbody>{''.join(rows)}</tbody></table>"
        )

    @classmethod
    def _build_html(cls, *, title: str, execution: Any, summary: dict) -> str:
        status = escape(str(getattr(execution, "run_status", "unknown")))
        name = escape(str(getattr(execution, "name", "")))
        platform = escape(str(getattr(execution, "platform", "")))
        started = summary.get("started_at") or "—"
        finished = summary.get("finished_at") or "—"
        result = summary.get("result") if isinstance(summary.get("result"), dict) else {}
        total = result.get("total", len(result.get("steps") or []))
        passed = result.get("passed", 0)
        failed = result.get("failed", 0)
        step_table = cls._step_rows_html(summary)
        return f"""<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8"/>
  <title>{escape(title)}</title>
  <style>
    body {{ font-family: system-ui, sans-serif; margin: 24px; color: #252f4a; background: #fafbfc; }}
    .card {{ background: #fff; border: 1px solid #eaebf1; border-radius: 8px; padding: 16px 20px; margin-bottom: 16px; }}
    h1 {{ font-size: 20px; margin: 0 0 12px; }}
    h2 {{ font-size: 15px; margin: 0 0 10px; }}
    .meta {{ display: flex; flex-wrap: wrap; gap: 12px 20px; font-size: 13px; color: #78829d; }}
    .stats {{ display: flex; gap: 16px; margin-top: 12px; }}
    .stat {{ padding: 8px 14px; border-radius: 6px; background: #f9f9f9; font-size: 13px; }}
    .status-passed, .pass .status-pass {{ color: #389e0d; }}
    .status-failed, .fail .status-fail {{ color: #cf1322; }}
    table {{ width: 100%; border-collapse: collapse; font-size: 13px; }}
    th, td {{ border: 1px solid #eaebf1; padding: 8px 10px; text-align: left; }}
    th {{ background: #f9f9f9; }}
    tr.pass td {{ background: #f6ffed; }}
    tr.fail td {{ background: #fff1f0; }}
  </style>
</head>
<body>
  <div class="card">
    <h1>{escape(title)}</h1>
    <div class="meta">
      <span>执行名称：{name}</span>
      <span>平台：{platform}</span>
      <span class="status-{status}">状态：{status}</span>
      <span>开始：{escape(str(started))}</span>
      <span>结束：{escape(str(finished))}</span>
    </div>
    <div class="stats">
      <div class="stat">总步骤：{total}</div>
      <div class="stat">通过：{passed}</div>
      <div class="stat">失败：{failed}</div>
    </div>
  </div>
  <div class="card">
    <h2>步骤明细</h2>
    {step_table}
  </div>
</body>
</html>"""

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await AppReportCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="测试报告不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: AppReportQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        if search and search.project_id:
            pid = search.project_id[1] if isinstance(search.project_id, tuple) else search.project_id
            if pid:
                await backfill_missing_execution_reports(auth.db, project_id=int(pid))
        result = await AppReportCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=AppReportOutSchema,
        )
        result["items"] = [
            AppReportOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: AppReportCreateSchema) -> dict:
        obj = await AppReportCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建测试报告失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: AppReportUpdateSchema) -> dict:
        exist = await AppReportCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="测试报告不存在")
        obj = await AppReportCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新测试报告失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await AppReportCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def generate_service(cls, auth: AuthSchema, data: AppReportGenerateSchema) -> dict:
        execution = await AppExecutionCRUD(auth).get_obj_by_id_crud(id=data.execution_id)
        if not execution or execution.project_id != data.project_id:
            raise CustomException(msg="执行记录不存在")
        title = data.title.strip() if data.title and data.title.strip() else None
        report_id = await ensure_execution_report(auth, execution=execution, title=title)
        if not report_id:
            raise CustomException(msg="执行尚未结束，无法生成报告")
        obj = await AppReportCRUD(auth).get_obj_by_id_crud(id=report_id)
        if not obj:
            raise CustomException(msg="生成测试报告失败")
        return cls._out(obj)

    @classmethod
    async def dashboard_service(cls, auth: AuthSchema, project_id: int) -> dict:
        await backfill_missing_execution_reports(auth.db, project_id=project_id)
        exec_crud = AppExecutionCRUD(auth)
        report_crud = AppReportCRUD(auth)
        exec_search = AppExecutionQueryParam(project_id=project_id)
        report_search = AppReportQueryParam(project_id=project_id)
        exec_page = await exec_crud.page(
            offset=0,
            limit=500,
            order_by=[{"updated_time": "desc"}],
            search=exec_search.__dict__,
            out_schema=AppExecutionOutSchema,
        )
        report_page = await report_crud.page(
            offset=0,
            limit=1,
            order_by=[{"updated_time": "desc"}],
            search=report_search.__dict__,
            out_schema=AppReportOutSchema,
        )
        raw_items = exec_page.get("items") or []
        items = [AppExecutionOutSchema.model_validate(item).model_dump() for item in raw_items]
        passed = failed = running = 0
        by_platform: dict[str, int] = {}
        for row in items:
            status = row.get("run_status")
            platform = str(row.get("platform") or "unknown")
            by_platform[platform] = by_platform.get(platform, 0) + 1
            if status == "passed":
                passed += 1
            elif status == "failed":
                failed += 1
            elif status in ("running", "pending"):
                running += 1
        total = len(items)
        finished = passed + failed
        pass_rate = round((passed / finished) * 100, 1) if finished else 0.0
        recent = [
            {
                "id": row.get("id"),
                "name": row.get("name"),
                "run_status": row.get("run_status"),
                "platform": row.get("platform"),
                "progress": row.get("progress"),
                "started_at": row.get("started_at"),
                "finished_at": row.get("finished_at"),
            }
            for row in items[:8]
        ]
        return {
            "total_executions": total,
            "passed_executions": passed,
            "failed_executions": failed,
            "running_executions": running,
            "pass_rate": pass_rate,
            "total_reports": int(report_page.get("total") or 0),
            "by_platform": by_platform,
            "recent_executions": recent,
        }
