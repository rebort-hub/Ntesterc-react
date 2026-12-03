# @author: ntesterc

from __future__ import annotations

from typing import Any

from ..base import BaseChannelAdapter, SendPayload, SendResult
from ._http import post_json


class WecomBotAdapter(BaseChannelAdapter):
    channel_type = "wecom_bot"

    async def send(self, config: dict[str, Any], payload: SendPayload) -> SendResult:
        webhook_url = (config.get("webhook_url") or "").strip()
        if not webhook_url:
            return SendResult(ok=False, error="缺少 webhook_url 配置")

        text = self._format_text(payload)
        if payload.msg_type == "markdown":
            body = {"msgtype": "markdown", "markdown": {"content": text}}
        else:
            body = {"msgtype": "text", "text": {"content": text}}

        status, data = await post_json(webhook_url, body)
        if status >= 400:
            return SendResult(ok=False, error=f"HTTP {status}", detail={"response": data})
        if isinstance(data, dict) and data.get("errcode", 0) != 0:
            return SendResult(ok=False, error=str(data.get("errmsg", data)), detail={"response": data})
        return SendResult(ok=True, detail={"response": data})

    @staticmethod
    def _format_text(payload: SendPayload) -> str:
        if payload.title and payload.content:
            return f"{payload.title}\n\n{payload.content}"
        return payload.content or payload.title
