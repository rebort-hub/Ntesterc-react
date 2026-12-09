# @author: ntesterc
"""服务环境凭据加解密（独立模块，避免与 service_connector 循环导入）。"""

from __future__ import annotations

import base64
import hashlib

from app.ntesterc_config.ntesterc_setting import settings


def _fernet():
    from cryptography.fernet import Fernet

    digest = hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()
    key = base64.urlsafe_b64encode(digest)
    return Fernet(key)


def encrypt_secret(plain: str) -> str:
    return _fernet().encrypt(plain.encode("utf-8")).decode("utf-8")


def decrypt_secret(cipher: str) -> str:
    return _fernet().decrypt(cipher.encode("utf-8")).decode("utf-8")
