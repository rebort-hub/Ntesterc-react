# @author: ntesterc
"""批量作业完成后的通知派发（对接 ntesterc_notification）。"""

from __future__ import annotations

import re
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_logging import log

DEFAULT_TITLE = "【接口自动化】批量作业 {{batch_name}} {{status_label}}"
DEFAULT_CONTENT = """批量作业执行完成

- 作业：{{batch_name}} (#{{batch_id}})
- 执行ID：{{execution_id}}
- 状态：{{run_status}}（{{status_label}}）
- 通过/失败/总数：{{passed_items}} / {{failed_items}} / {{total_items}}
- 报告ID：{{report_id}}
"""


def _render_template(template: str, ctx: dict[str, Any]) -> str:
    def repl(match: re.Match[str]) -> str:
        key = match.group(1).strip()
        val = ctx.get(key)
        return "" if val is None else str(val)

    return re.sub(r"\{\{([^}]+)\}\}", repl, template)


def _status_label(run_status: str) -> str:
    return {
        "passed": "执行成功",
        "failed": "执行失败",
        "cancelled": "已取消",
    }.get(run_status, run_status)


def _should_notify(when: str, run_status: str) -> bool:
    mode = (when or "always").strip().lower()
    if mode in {"always", "all", "on_complete"}:
        return run_status in {"passed", "failed", "cancelled"}
    if mode in {"on_success", "success", "passed"}:
        return run_status == "passed"
    if mode in {"on_failure", "failure", "failed"}:
        return run_status in {"failed", "cancelled"}
    return run_status in {"passed", "failed", "cancelled"}


def _build_context(
    *,
    batch: Any,
    execution: Any,
    run_status: str,
    summary: dict[str, Any] | None,
    report_id: int | None,
) -> dict[str, Any]:
    summary = summary if isinstance(summary, dict) else {}
    return {
        "batch_id": getattr(batch, "id", ""),
        "batch_name": getattr(batch, "name", "") or summary.get("batch_name", ""),
        "batch_code": getattr(batch, "code", ""),
        "project_id": getattr(batch, "project_id", ""),
        "execution_id": getattr(execution, "id", ""),
        "run_status": run_status,
        "status_label": _status_label(run_status),
        "passed_items": summary.get("passed_items", getattr(execution, "passed_items", 0)),
        "failed_items": summary.get("failed_items", getattr(execution, "failed_items", 0)),
        "total_items": summary.get("total_items", getattr(execution, "total_items", 0)),
        "executed_items": summary.get("executed_items", ""),
        "report_id": report_id or getattr(execution, "report_id", "") or "",
        "error_message": getattr(execution, "error_message", "") or "",
    }


async def dispatch_batch_completion_notify(
    auth: AuthSchema,
    *,
    batch: Any,
    execution: Any,
    run_status: str,
    summary: dict[str, Any] | None = None,
    report_id: int | None = None,
) -> dict[str, Any] | None:
    """根据 batch.notify_config 在作业终态时发送通知；失败不影响主流程。"""
    notify_config = getattr(batch, "notify_config", None)
    if not isinstance(notify_config, dict) or not notify_config.get("enabled"):
        return None

    when = str(notify_config.get("when") or "always")
    if not _should_notify(when, run_status):
        return None

    channel_id = notify_config.get("channel_id")
    channel_code = notify_config.get("channel_code")
    if not channel_id and not channel_code:
        log.warning("批量作业通知未配置 channel_id/channel_code batch_id=%s", getattr(batch, "id", None))
        return None

    ctx = _build_context(
        batch=batch,
        execution=execution,
        run_status=run_status,
        summary=summary,
        report_id=report_id,
    )
    title = _render_template(str(notify_config.get("title_template") or DEFAULT_TITLE), ctx)
    content = _render_template(str(notify_config.get("content_template") or DEFAULT_CONTENT), ctx)
    recipients = notify_config.get("recipients")
    if isinstance(recipients, str):
        recipients = [x.strip() for x in recipients.split(",") if x.strip()]
    msg_type = str(notify_config.get("msg_type") or "markdown")

    try:
        from app.ntesterc_plugin.ntesterc_notification.dispatcher.service import NotificationDispatcherService

        return await NotificationDispatcherService.send(
            auth,
            channel_id=int(channel_id) if channel_id else None,
            channel_code=str(channel_code).strip() if channel_code else None,
            scope_type=str(notify_config.get("scope_type") or "platform"),
            project_id=notify_config.get("project_id") or getattr(batch, "project_id", None),
            title=title,
            content=content,
            recipients=recipients if isinstance(recipients, list) else None,
            msg_type=msg_type,
            source_module="apitest",
            source_ref=f"run_batch:{getattr(execution, 'id', '')}",
        )
    except Exception:
        log.exception(
            "批量作业通知发送失败 batch_id=%s execution_id=%s",
            getattr(batch, "id", None),
            getattr(execution, "id", None),
        )
        return None
