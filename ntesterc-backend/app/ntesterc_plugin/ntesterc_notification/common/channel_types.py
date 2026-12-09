# @author: ntesterc
"""通知渠道类型注册表（可扩展）。"""

from __future__ import annotations

CHANNEL_TYPES: dict[str, dict[str, str]] = {
    "wecom_bot": {"label": "企业微信机器人", "category": "webhook"},
    "dingtalk_bot": {"label": "钉钉群机器人", "category": "webhook"},
    "dingtalk_app": {"label": "钉钉企业应用", "category": "app"},
    "feishu_bot": {"label": "飞书群机器人", "category": "webhook"},
    "feishu_app": {"label": "飞书企业应用", "category": "app"},
    "telegram": {"label": "Telegram", "category": "bot"},
    "email": {"label": "邮箱 SMTP", "category": "email"},
}


def list_channel_types() -> list[dict[str, str]]:
    return [{"type": k, **v} for k, v in CHANNEL_TYPES.items()]


def is_valid_channel_type(channel_type: str) -> bool:
    return channel_type in CHANNEL_TYPES
