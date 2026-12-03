# @author: ntesterc

from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from typing import Any


@dataclass
class SendPayload:
    title: str = ""
    content: str = ""
    recipients: list[str] | None = None
    msg_type: str = "text"  # text | markdown | html


@dataclass
class SendResult:
    ok: bool
    detail: dict[str, Any] | None = None
    error: str | None = None


class BaseChannelAdapter(ABC):
    channel_type: str

    @abstractmethod
    async def send(self, config: dict[str, Any], payload: SendPayload) -> SendResult:
        raise NotImplementedError

    async def test(self, config: dict[str, Any]) -> SendResult:
        return await self.send(
            config,
            SendPayload(
                title="测试通知",
                content="这是一条来自 Ntesterc 通知中心的测试消息。",
                msg_type="text",
            ),
        )
