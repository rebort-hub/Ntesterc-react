# @author: ntesterc
"""缺陷创建 / 状态变更时的多渠道通知派发。"""

from __future__ import annotations

from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.api.v1.ntesterc_system.user.crud import UserCRUD
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_plugin.ntesterc_notification.channel.crud import NotificationChannelCRUD
from app.ntesterc_plugin.ntesterc_notification.dispatcher.service import NotificationDispatcherService

STATUS_LABELS: dict[str, str] = {
    "open": "新建",
    "confirmed": "已指派",
    "in_progress": "处理中",
    "fixed": "已修复",
    "verified": "已验证",
    "closed": "已关闭",
    "reopened": "重新打开",
}

SEVERITY_LABELS: dict[str, str] = {
    "critical": "致命",
    "major": "严重",
    "normal": "一般",
    "minor": "次要",
    "trivial": "轻微",
}


def _status_label(status: str | None) -> str:
    key = (status or "").strip()
    return STATUS_LABELS.get(key, key or "-")


def _severity_label(severity: str | None) -> str:
    key = (severity or "").strip()
    return SEVERITY_LABELS.get(key, key or "-")


def _normalize_cc_ids(cc_ids: Any) -> list[int]:
    if not isinstance(cc_ids, list):
        return []
    result: list[int] = []
    for item in cc_ids:
        try:
            uid = int(item)
        except (TypeError, ValueError):
            continue
        if uid > 0:
            result.append(uid)
    return result


def _collect_user_ids(defect: Any) -> list[int]:
    ids: list[int] = []
    for raw in (
        getattr(defect, "assignee_id", None),
        getattr(defect, "reporter_id", None),
        *_normalize_cc_ids(getattr(defect, "cc_ids", None)),
    ):
        try:
            uid = int(raw) if raw is not None else 0
        except (TypeError, ValueError):
            continue
        if uid > 0 and uid not in ids:
            ids.append(uid)
    return ids


async def _resolve_recipient_emails(auth: AuthSchema, defect: Any) -> list[str]:
    user_ids = _collect_user_ids(defect)
    if not user_ids:
        return []
    users = await UserCRUD(auth).get_list_crud(search={"id": ("in", user_ids)})
    emails: list[str] = []
    for user in users:
        email = (getattr(user, "email", None) or "").strip()
        if email and email not in emails:
            emails.append(email)
    return emails


async def _list_active_channels(auth: AuthSchema, project_id: int | None) -> list[Any]:
    rows = await NotificationChannelCRUD(auth).get_obj_list_crud(
        search={"channel_status": ("eq", "active")},
    )
    result = []
    for row in rows:
        scope = getattr(row, "scope_type", "platform")
        if scope == "platform":
            result.append(row)
            continue
        if scope == "project" and project_id and getattr(row, "project_id", None) == project_id:
            result.append(row)
    return result


def _build_created_message(defect: Any, *, assignee_name: str, cc_names: str) -> tuple[str, str]:
    title = f"【缺陷】新建 {getattr(defect, 'code', '')} {getattr(defect, 'title', '')}"
    content = "\n".join(
        [
            f"缺陷编码：{getattr(defect, 'code', '')}",
            f"标题：{getattr(defect, 'title', '')}",
            f"严重程度：{_severity_label(getattr(defect, 'severity', None))}",
            f"优先级：{getattr(defect, 'priority', '') or '-'}",
            f"状态：{_status_label(getattr(defect, 'defect_status', None))}",
            f"处理人：{assignee_name or '-'}",
            f"抄送：{cc_names or '-'}",
            f"环境：{getattr(defect, 'environment', None) or '-'}",
        ]
    )
    return title, content


def _build_status_message(
    defect: Any,
    *,
    old_status: str,
    new_status: str,
    assignee_name: str,
) -> tuple[str, str]:
    title = (
        f"【缺陷】状态变更 {getattr(defect, 'code', '')} "
        f"{_status_label(old_status)} → {_status_label(new_status)}"
    )
    content = "\n".join(
        [
            f"缺陷编码：{getattr(defect, 'code', '')}",
            f"标题：{getattr(defect, 'title', '')}",
            f"状态：{_status_label(old_status)} → {_status_label(new_status)}",
            f"严重程度：{_severity_label(getattr(defect, 'severity', None))}",
            f"处理人：{assignee_name or '-'}",
        ]
    )
    return title, content


async def _user_display_map(auth: AuthSchema, user_ids: list[int]) -> dict[int, str]:
    if not user_ids:
        return {}
    users = await UserCRUD(auth).get_list_crud(search={"id": ("in", user_ids)})
    mapping: dict[int, str] = {}
    for user in users:
        uid = int(getattr(user, "id", 0) or 0)
        if not uid:
            continue
        mapping[uid] = str(getattr(user, "name", None) or getattr(user, "username", None) or uid)
    return mapping


async def dispatch_defect_notifications(
    auth: AuthSchema,
    *,
    defect: Any,
    event: str,
    old_status: str | None = None,
) -> list[dict[str, Any]]:
    """
    向所有已启用渠道发送缺陷通知。

    - email：收件人为处理人 / 报告人 / 抄送人绑定邮箱
    - 其它渠道（企微/钉钉/飞书等）：推送到渠道自身配置（如 webhook）
    发送失败只记日志，不影响缺陷主流程。
    """
    project_id = getattr(defect, "project_id", None)
    try:
        project_id = int(project_id) if project_id is not None else None
    except (TypeError, ValueError):
        project_id = None

    channels = await _list_active_channels(auth, project_id)
    if not channels:
        log.info("缺陷通知跳过：无已启用渠道 defect_id=%s", getattr(defect, "id", None))
        return []

    user_ids = _collect_user_ids(defect)
    name_map = await _user_display_map(auth, user_ids)
    assignee_id = getattr(defect, "assignee_id", None)
    try:
        assignee_id_int = int(assignee_id) if assignee_id is not None else 0
    except (TypeError, ValueError):
        assignee_id_int = 0
    assignee_name = name_map.get(assignee_id_int, "")
    cc_names = "、".join(
        name_map[uid] for uid in _normalize_cc_ids(getattr(defect, "cc_ids", None)) if uid in name_map
    )

    if event == "created":
        title, content = _build_created_message(defect, assignee_name=assignee_name, cc_names=cc_names)
    else:
        title, content = _build_status_message(
            defect,
            old_status=old_status or "",
            new_status=str(getattr(defect, "defect_status", "") or ""),
            assignee_name=assignee_name,
        )

    emails = await _resolve_recipient_emails(auth, defect)
    results: list[dict[str, Any]] = []

    for channel in channels:
        channel_type = str(getattr(channel, "channel_type", "") or "")
        recipients = emails if channel_type == "email" else None
        if channel_type == "email" and not recipients:
            log.warning(
                "缺陷邮件通知跳过：处理人/抄送人未绑定邮箱 channel_id=%s defect_id=%s",
                getattr(channel, "id", None),
                getattr(defect, "id", None),
            )
            continue
        try:
            result = await NotificationDispatcherService.send(
                auth,
                channel_id=int(channel.id),
                title=title,
                content=content,
                recipients=recipients,
                msg_type="text",
                source_module="project_defect",
                source_ref=f"defect:{getattr(defect, 'id', '')}:{event}",
            )
            results.append(result)
        except Exception:
            log.exception(
                "缺陷通知发送失败 channel_id=%s channel_type=%s defect_id=%s event=%s",
                getattr(channel, "id", None),
                channel_type,
                getattr(defect, "id", None),
                event,
            )
    return results
