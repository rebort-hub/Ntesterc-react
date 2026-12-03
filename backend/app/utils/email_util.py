# -*- coding: utf-8 -*-
# @author: ntesterc

import smtplib
from email.message import EmailMessage

from app.config.setting import settings
from app.core.logger import log


class EmailUtil:
    """简单 SMTP 邮件发送工具。"""

    @classmethod
    def send_mail(cls, to_addr: str, subject: str, content: str) -> None:
        """
        发送纯文本邮件。

        参数:
        - to_addr (str): 收件人邮箱。
        - subject (str): 邮件主题。
        - content (str): 邮件正文。

        异常:
        - ValueError: SMTP 未配置或发送失败时抛出。
        """
        if not settings.EMAIL_ENABLE:
            log.warning("邮件服务未启用，跳过发送。收件人: {}，主题: {}", to_addr, subject)
            log.info("邮件正文: {}", content)
            return

        if not settings.EMAIL_SMTP_HOST or not settings.EMAIL_SMTP_USER:
            raise ValueError("邮件服务未配置，请在 backend/env/.env 中设置 EMAIL_SMTP_*")

        sender = settings.EMAIL_FROM or settings.EMAIL_SMTP_USER
        msg = EmailMessage()
        msg["From"] = sender
        msg["To"] = to_addr
        msg["Subject"] = subject
        msg.set_content(content)

        try:
            if settings.EMAIL_SMTP_USE_SSL:
                with smtplib.SMTP_SSL(
                    settings.EMAIL_SMTP_HOST,
                    settings.EMAIL_SMTP_PORT,
                    timeout=15,
                ) as smtp:
                    if settings.EMAIL_SMTP_PASSWORD:
                        smtp.login(settings.EMAIL_SMTP_USER, settings.EMAIL_SMTP_PASSWORD)
                    smtp.send_message(msg)
            else:
                with smtplib.SMTP(
                    settings.EMAIL_SMTP_HOST,
                    settings.EMAIL_SMTP_PORT,
                    timeout=15,
                ) as smtp:
                    smtp.starttls()
                    if settings.EMAIL_SMTP_PASSWORD:
                        smtp.login(settings.EMAIL_SMTP_USER, settings.EMAIL_SMTP_PASSWORD)
                    smtp.send_message(msg)
        except Exception as exc:
            log.error("邮件发送失败: {}", exc)
            raise ValueError("邮件发送失败，请稍后重试") from exc

        log.info("邮件已发送至 {}", to_addr)
