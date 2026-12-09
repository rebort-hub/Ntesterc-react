# @author: ntesterc

from __future__ import annotations

from typing import Any

from ..base import BaseChannelAdapter, SendPayload, SendResult
from ._http import post_json


class TelegramAdapter(BaseChannelAdapter):
    channel_type = "telegram"

    async def send(self, config: dict[str, Any], payload: SendPayload) -> SendResult:
        token = (config.get("bot_token") or "").strip()
        if not token:
            return SendResult(ok=False, error="缺少 bot_token 配置")

        chat_ids = payload.recipients or config.get("default_chat_ids") or []
        if isinstance(chat_ids, str):
            chat_ids = [chat_ids]
        default_chat = (config.get("chat_id") or "").strip()
        if default_chat and default_chat not in chat_ids:
            chat_ids = [default_chat, *chat_ids]
        if not chat_ids:
            return SendResult(ok=False, error="缺少 chat_id / recipients")

        text = self._format_text(payload)
        parse_mode = "HTML" if payload.msg_type == "html" else ("Markdown" if payload.msg_type == "markdown" else None)
        url = f"https://api.telegram.org/bot{token}/sendMessage"
        last_detail: dict[str, Any] | None = None
        for chat_id in chat_ids:
            body: dict[str, Any] = {"chat_id": chat_id, "text": text}
            if parse_mode:
                body["parse_mode"] = parse_mode
            status, data = await post_json(url, body)
            last_detail = {"chat_id": chat_id, "response": data}
            if status >= 400:
                return SendResult(ok=False, error=f"HTTP {status}", detail=last_detail)
            if isinstance(data, dict) and not data.get("ok"):
                return SendResult(ok=False, error=str(data.get("description", data)), detail=last_detail)
        return SendResult(ok=True, detail=last_detail)

    @staticmethod
    def _format_text(payload: SendPayload) -> str:
        if payload.title and payload.content:
            return f"<b>{payload.title}</b>\n\n{payload.content}" if payload.msg_type == "html" else f"*{payload.title}*\n\n{payload.content}"
        return payload.content or payload.title
