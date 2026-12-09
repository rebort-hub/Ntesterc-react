# @author: ntesterc

from __future__ import annotations

from .adapters.dingtalk_app import DingtalkAppAdapter
from .adapters.dingtalk_bot import DingtalkBotAdapter
from .adapters.email import EmailAdapter
from .adapters.feishu_app import FeishuAppAdapter
from .adapters.feishu_bot import FeishuBotAdapter
from .adapters.telegram import TelegramAdapter
from .adapters.wecom_bot import WecomBotAdapter
from .base import BaseChannelAdapter

_ADAPTERS: dict[str, BaseChannelAdapter] = {
    cls.channel_type: cls()
    for cls in (
        WecomBotAdapter,
        DingtalkBotAdapter,
        DingtalkAppAdapter,
        FeishuBotAdapter,
        FeishuAppAdapter,
        TelegramAdapter,
        EmailAdapter,
    )
}


def get_adapter(channel_type: str) -> BaseChannelAdapter | None:
    return _ADAPTERS.get(channel_type)
