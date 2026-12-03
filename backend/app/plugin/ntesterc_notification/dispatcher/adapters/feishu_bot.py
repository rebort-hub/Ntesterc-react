# @author: ntesterc

from __future__ import annotations

from typing import Any

from ..base import BaseChannelAdapter, SendPayload, SendResult
from ._http import feishu_sign, post_json


class FeishuBotAdapter(BaseChannelAdapter):
    channel_type = "feishu_bot"

    async def send(self, config: dict[str, Any], payload: SendPayload) -> SendResult:
        webhook_url = (config.get("webhook_url") or "").strip()
        if not webhook_url:
            return SendResult(ok=False, error="缺少 webhook_url 配置")

        text = self._format_text(payload)
        if payload.msg_type == "markdown":
            body: dict[str, Any] = {
                "msg_type": "interactive",
                "card": {
                    "header": {"title": {"tag": "plain_text", "content": payload.title or "通知"}},
                    "elements": [{"tag": "markdown", "content": payload.content or text}],
                },
            }
        else:
            body = {"msg_type": "text", "content": {"text": text}}

        secret = (config.get("secret") or "").strip()
        if secret:
            timestamp, sign = feishu_sign(secret)
            body["timestamp"] = timestamp
            body["sign"] = sign

        status, data = await post_json(webhook_url, body)
        if status >= 400:
            return SendResult(ok=False, error=f"HTTP {status}", detail={"response": data})
        if isinstance(data, dict) and data.get("code", 0) not in (0, None):
            return SendResult(ok=False, error=str(data.get("msg", data)), detail={"response": data})
        return SendResult(ok=True, detail={"response": data})

    @staticmethod
    def _format_text(payload: SendPayload) -> str:
        if payload.title and payload.content:
            return f"{payload.title}\n{payload.content}"
        return payload.content or payload.title
