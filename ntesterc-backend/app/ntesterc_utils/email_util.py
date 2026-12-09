# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import smtplib
from email.message import EmailMessage
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_logging import log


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
