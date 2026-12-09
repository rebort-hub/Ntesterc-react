# @author: ntesterc

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..run_batch.crud import ApiAutoRunBatchCRUD, ApiAutoRunBatchExecutionCRUD
from .crud import ApiAutoRunReportCRUD
from .generator import build_batch_report_html, compare_execution_summaries, summary_to_json_text
from .schema import ApiAutoRunReportCompareSchema, ApiAutoRunReportQueryParam


class ApiAutoRunReportService:
    @classmethod
    async def create_from_batch_execution(
        cls,
        auth: AuthSchema,
        *,
        execution_id: int,
    ) -> dict:
        execution = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_by_id_crud(execution_id)
        if not execution:
            raise CustomException(msg="执行记录不存在")
        batch = await ApiAutoRunBatchCRUD(auth).get_obj_by_id_crud(execution.batch_id)
        if not batch:
            raise CustomException(msg="批量作业不存在")
        summary = execution.result_summary if isinstance(execution.result_summary, dict) else {}
        run_status = execution.run_status or "failed"
        report_status = "passed" if run_status == "passed" else "failed"
        title = f"批量作业报告 · {batch.name} · #{execution.id}"
        html_content = build_batch_report_html(
            title=title,
            batch_name=batch.name,
            project_id=execution.project_id,
            execution_id=execution.id,
            run_status=run_status,
            summary=summary,
            started_at=str(execution.started_at) if execution.started_at else None,
            finished_at=str(execution.finished_at) if execution.finished_at else None,
        )
        row = await ApiAutoRunReportCRUD(auth).create_row(
            project_id=execution.project_id,
            report_type="batch",
            source_id=batch.id,
            execution_id=execution.id,
            title=title,
            summary=summary_to_json_text(summary),
            html_content=html_content,
            report_status=report_status,
        )
        return ApiAutoRunReportCRUD.out(row)

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, report_id: int) -> dict:
        row = await ApiAutoRunReportCRUD(auth).get_obj_by_id_crud(report_id)
        if not row:
            raise CustomException(msg="报告不存在")
        return ApiAutoRunReportCRUD.out(row)

    @classmethod
    async def get_html_service(cls, auth: AuthSchema, report_id: int) -> dict:
        row = await ApiAutoRunReportCRUD(auth).get_obj_by_id_crud(report_id)
        if not row:
            raise CustomException(msg="报告不存在")
        return {"id": row.id, "title": row.title, "html": row.html_content or ""}

    @classmethod
    async def get_list_service(
        cls, auth: AuthSchema, search: ApiAutoRunReportQueryParam | None = None, limit: int = 50
    ) -> list[dict]:
        rows = await ApiAutoRunReportCRUD(auth).get_obj_list_crud(search=search.__dict__ if search else {})
        out = []
        for row in list(rows)[:limit]:
            item = ApiAutoRunReportCRUD.out(row)
            item.pop("html_content", None)
            out.append(item)
        return out

    @classmethod
    async def compare_batch_executions_service(
        cls, auth: AuthSchema, data: ApiAutoRunReportCompareSchema
    ) -> dict:
        left = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_by_id_crud(data.left_execution_id)
        right = await ApiAutoRunBatchExecutionCRUD(auth).get_obj_by_id_crud(data.right_execution_id)
        if not left or not right:
            raise CustomException(msg="执行记录不存在")
        if left.project_id != right.project_id:
            raise CustomException(msg="两次执行不属于同一项目")
        left_summary = left.result_summary if isinstance(left.result_summary, dict) else {}
        right_summary = right.result_summary if isinstance(right.result_summary, dict) else {}
        return compare_execution_summaries(left_summary, right_summary)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoRunReportCRUD(auth).delete_obj_crud(ids=ids)
