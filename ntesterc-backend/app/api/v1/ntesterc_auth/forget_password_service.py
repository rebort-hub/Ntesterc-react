# -*- coding: utf-8 -*-
# @author: ntesterc
'''版权所有 (c) 2023-2027 Ntesterc 保留所有权利。
代码仅用于学习交流目的，未经商业授权不得用于商业用途和衍生任何副本，需要得到作者许可授权，或者购买全套源码，否则侵权必究
对应承担相应法责任，最终解释权归作者所有。咨询微信：Benicen 线上体验完整版源码交付个人授权无限制：666￥'''
import json
import random
import uuid
from redis.asyncio.client import Redis
from sqlalchemy.ext.asyncio import AsyncSession
from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.api.v1.ntesterc_system.user.crud import UserCRUD
from app.ntesterc_common.ntesterc_enums import RedisInitKeyConfig
from app.ntesterc_config.ntesterc_setting import settings
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log
from app.integrations.redis import RedisCURD
from app.ntesterc_utils.email_util import EmailUtil
from app.ntesterc_utils.hash_bcrpy_util import PwdUtil


class ForgetPasswordService:
    """忘记密码：邮箱校验 → 验证码 → 重置密码。"""

    @classmethod
    def _normalize_email(cls, email: str) -> str:
        return email.strip().lower()

    @classmethod
    async def _get_user_by_email(cls, db: AsyncSession, email: str):
        auth = AuthSchema(db=db)
        user = await UserCRUD(auth).get_by_email_crud(email=email)
        if not user:
            raise CustomException(msg="该邮箱未绑定任何用户")
        if user.status == "1":
            raise CustomException(msg="用户已停用，无法重置密码")
        if user.is_superuser:
            raise CustomException(msg="超级管理员密码不能通过此方式重置")
        if not user.email:
            raise CustomException(msg="该用户未绑定邮箱")
        return user

    @classmethod
    async def check_email_service(cls, db: AsyncSession, email: str) -> dict:
        """校验邮箱是否已绑定用户。"""
        email = cls._normalize_email(email)
        user = await cls._get_user_by_email(db=db, email=email)
        return {
            "email": email,
            "username": user.username,
            "bound": True,
        }

    @classmethod
    async def send_code_service(cls, db: AsyncSession, redis: Redis, email: str) -> dict:
        """向绑定邮箱发送 6 位验证码。"""
        email = cls._normalize_email(email)
        user = await cls._get_user_by_email(db=db, email=email)

        lock_key = f"{RedisInitKeyConfig.FORGET_PASSWORD_SEND_LOCK.key}:{email}"
        if await RedisCURD(redis).exists(lock_key):
            raise CustomException(msg="发送过于频繁，请稍后再试")

        code = f"{random.randint(0, 999999):06d}"
        code_key = f"{RedisInitKeyConfig.FORGET_PASSWORD_CODE.key}:{email}"
        await RedisCURD(redis).set(
            key=code_key,
            value=code,
            expire=settings.FORGET_PASSWORD_CODE_EXPIRE_SECONDS,
        )
        await RedisCURD(redis).set(
            key=lock_key,
            value="1",
            expire=settings.FORGET_PASSWORD_SEND_INTERVAL_SECONDS,
        )

        subject = f"{settings.TITLE.strip()} - 密码重置验证码"
        content = (
            f"您好 {user.username}，\n\n"
            f"您正在重置 {settings.TITLE.strip()} 账号密码，验证码为：{code}\n"
            f"有效期 {settings.FORGET_PASSWORD_CODE_EXPIRE_SECONDS // 60} 分钟，请勿泄露给他人。\n\n"
            "如非本人操作，请忽略此邮件。"
        )
        try:
            EmailUtil.send_mail(to_addr=email, subject=subject, content=content)
        except ValueError as exc:
            await RedisCURD(redis).delete(code_key)
            await RedisCURD(redis).delete(lock_key)
            raise CustomException(msg=str(exc)) from exc

        if not settings.EMAIL_ENABLE:
            log.info("忘记密码验证码（开发模式）邮箱={} 验证码={}", email, code)

        return {
            "email": email,
            "expire_seconds": settings.FORGET_PASSWORD_CODE_EXPIRE_SECONDS,
            "resend_interval_seconds": settings.FORGET_PASSWORD_SEND_INTERVAL_SECONDS,
        }

    @classmethod
    async def verify_code_service(cls, redis: Redis, email: str, code: str) -> dict:
        """校验邮箱验证码并签发短期重置令牌。"""
        email = cls._normalize_email(email)
        code = code.strip()
        if len(code) != 6 or not code.isdigit():
            raise CustomException(msg="验证码格式不正确")

        code_key = f"{RedisInitKeyConfig.FORGET_PASSWORD_CODE.key}:{email}"
        stored = await RedisCURD(redis).get(code_key)
        if not stored:
            raise CustomException(msg="验证码已过期或不存在")
        if str(stored) != code:
            raise CustomException(msg="验证码错误")

        reset_token = str(uuid.uuid4())
        token_key = f"{RedisInitKeyConfig.FORGET_PASSWORD_RESET.key}:{reset_token}"
        await RedisCURD(redis).set(
            key=token_key,
            value=json.dumps({"email": email}),
            expire=settings.FORGET_PASSWORD_RESET_TOKEN_EXPIRE_SECONDS,
        )
        await RedisCURD(redis).delete(code_key)

        return {
            "reset_token": reset_token,
            "expire_seconds": settings.FORGET_PASSWORD_RESET_TOKEN_EXPIRE_SECONDS,
        }

    @classmethod
    async def reset_password_service(
        cls,
        db: AsyncSession,
        redis: Redis,
        reset_token: str,
        new_password: str,
        confirm_password: str,
    ) -> dict:
        """凭重置令牌设置新密码。"""
        if not new_password or not confirm_password:
            raise CustomException(msg="密码不能为空")
        if new_password != confirm_password:
            raise CustomException(msg="两次输入的密码不一致")
        if len(new_password) < 6:
            raise CustomException(msg="密码长度不能少于6位")

        token_key = f"{RedisInitKeyConfig.FORGET_PASSWORD_RESET.key}:{reset_token}"
        payload = await RedisCURD(redis).get(token_key)
        if not payload:
            raise CustomException(msg="重置令牌无效或已过期")

        try:
            data = json.loads(payload)
            email = cls._normalize_email(data.get("email", ""))
        except (TypeError, json.JSONDecodeError):
            raise CustomException(msg="重置令牌无效") from None

        user = await cls._get_user_by_email(db=db, email=email)
        auth = AuthSchema(db=db)
        password_hash = PwdUtil.set_password_hash(password=new_password)
        await UserCRUD(auth).change_password_crud(id=user.id, password_hash=password_hash)
        await RedisCURD(redis).delete(token_key)

        log.info("用户 {} 通过邮箱 {} 完成忘记密码重置", user.username, email)
        return {"username": user.username}
