# @author: ntesterc
"""发布状态机：draft → in_review → active → deprecated"""

from __future__ import annotations

from typing import Any

from app.ntesterc_core.ntesterc_exceptions import CustomException

PUBLISH_STATUSES = frozenset({"draft", "in_review", "active", "deprecated"})
# 历史兼容：各资源曾用 published / enabled 表示可执行
LEGACY_ACTIVE_ALIASES = frozenset({"active", "published", "enabled"})
LEGACY_DEPRECATED_ALIASES = frozenset({"deprecated", "archived", "disabled"})

TRANSITIONS: dict[str, dict[str, str]] = {
    "draft": {"submit_review": "in_review"},
    "in_review": {"approve": "active", "reject": "draft"},
    "active": {"deprecate": "deprecated"},
    "deprecated": {"reactivate": "draft"},
}

RESOURCE_STATUS_FIELD: dict[str, str] = {
    "request": "request_status",
    "test_case": "case_status",
    "collection": "collection_status",
    "run_batch": "batch_status",
}

PUBLISH_STATUS_LABEL: dict[str, str] = {
    "draft": "草稿",
    "in_review": "审核中",
    "active": "已发布",
    "deprecated": "已废弃",
}

TRANSITION_ACTION_LABEL: dict[str, str] = {
    "submit_review": "提交审核",
    "approve": "通过",
    "reject": "驳回",
    "deprecate": "废弃",
    "reactivate": "重新激活",
}

BATCH_ITEM_TYPE_LABEL: dict[str, str] = {
    "request": "接口",
    "test_case": "用例",
    "testcase": "用例",
    "collection": "集合",
}


def publish_status_label(status: str | None) -> str:
    normalized = normalize_publish_status(status)
    return PUBLISH_STATUS_LABEL.get(normalized, str(status or "草稿"))


def transition_action_label(action: str | None) -> str:
    act = str(action or "").strip().lower()
    return TRANSITION_ACTION_LABEL.get(act, act)


def batch_item_type_label(item_type: str) -> str:
    key = str(item_type or "").strip().lower()
    return BATCH_ITEM_TYPE_LABEL.get(key, item_type)


def normalize_publish_status(status: str | None) -> str:
    raw = str(status or "draft").strip().lower()
    if raw in LEGACY_DEPRECATED_ALIASES:
        return "deprecated"
    if raw in LEGACY_ACTIVE_ALIASES:
        return "active"
    if raw in PUBLISH_STATUSES:
        return raw
    if raw == "archived":
        return "deprecated"
    return raw


def is_published_active(status: str | None) -> bool:
    return normalize_publish_status(status) == "active"


def resolve_transition(current: str, action: str) -> str:
    cur = normalize_publish_status(current)
    act = str(action or "").strip().lower()
    mapping = TRANSITIONS.get(cur, {})
    if act not in mapping:
        raise CustomException(
            msg=f"当前状态「{publish_status_label(cur)}」不允许操作「{transition_action_label(act)}」"
        )
    return mapping[act]


def get_status_value(obj: Any, resource_type: str) -> str:
    field = RESOURCE_STATUS_FIELD.get(resource_type)
    if not field:
        raise CustomException(msg=f"不支持的资源类型: {resource_type}")
    return normalize_publish_status(getattr(obj, field, None))
