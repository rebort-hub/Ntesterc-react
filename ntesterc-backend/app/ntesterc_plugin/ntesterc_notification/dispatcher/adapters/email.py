# @author: ntesterc

from __future__ import annotations

import asyncio
import smtplib
import ssl
from email.message import EmailMessage
from typing import Any

from ..base import BaseChannelAdapter, SendPayload, SendResult


class EmailAdapter(BaseChannelAdapter):
    channel_type = "email"

    async def send(self, config: dict[str, Any], payload: SendPayload) -> SendResult:
        host = (config.get("smtp_host") or "").strip()
        sender = (config.get("sender") or config.get("username") or "").strip()
        if not host or not sender:
            return SendResult(ok=False, error="缺少 smtp_host 或 sender 配置")

        recipients = payload.recipients or config.get("default_recipients") or []
        if isinstance(recipients, str):
            recipients = [recipients]
        recipients = [r.strip() for r in recipients if r and str(r).strip()]
        if not recipients:
            return SendResult(ok=False, error="缺少收件人 recipients")

        subject = payload.title or "通知"
        body = payload.content or ""
        msg_type = payload.msg_type or "text"

        try:
            await asyncio.to_thread(self._send_sync, config, sender, recipients, subject, body, msg_type)
        except Exception as exc:
            return SendResult(ok=False, error=str(exc))
        return SendResult(ok=True, detail={"recipients": recipients})

    @staticmethod
    def _send_sync(
        config: dict[str, Any],
        sender: str,
        recipients: list[str],
        subject: str,
        body: str,
        msg_type: str,
    ) -> None:
        port = int(config.get("smtp_port") or 465)
        username = (config.get("username") or "").strip()
        password = config.get("password") or ""
        use_ssl = bool(config.get("use_ssl", port == 465))
        use_tls = bool(config.get("use_tls", port == 587 and not use_ssl))

        msg = EmailMessage()
        msg["From"] = sender
        msg["To"] = ", ".join(recipients)
        msg["Subject"] = subject
        if msg_type == "html":
            msg.set_content(body, subtype="html")
        else:
            msg.set_content(body)

        if use_ssl:
            context = ssl.create_default_context()
            with smtplib.SMTP_SSL(config["smtp_host"], port, context=context, timeout=30) as smtp:
                if username:
                    smtp.login(username, password)
                smtp.send_message(msg)
            return

        with smtplib.SMTP(config["smtp_host"], port, timeout=30) as smtp:
            if use_tls:
                smtp.starttls(context=ssl.create_default_context())
            if username:
                smtp.login(username, password)
            smtp.send_message(msg)
