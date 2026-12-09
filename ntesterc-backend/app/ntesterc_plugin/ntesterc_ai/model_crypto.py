# -*- coding: utf-8 -*-
# @author: ntesterc

import base64
import hashlib

from Crypto.Cipher import AES
from Crypto.Util.Padding import unpad

from app.ntesterc_config.ntesterc_setting import settings


def _evp_bytes_to_key(
    password: bytes, salt: bytes, key_len: int, iv_len: int
) -> tuple[bytes, bytes]:
    derived = b""
    previous = b""
    while len(derived) < key_len + iv_len:
        previous = hashlib.md5(previous + password + salt).digest()
        derived += previous
    return derived[:key_len], derived[key_len: key_len + iv_len]


def decrypt_aisaas_api_key(ciphertext: str | None) -> str:
    """解密前端 CryptoJS 加密的 API Key（与 VITE_SAAS_SECRET_KEY 对应）。"""
    if not ciphertext:
        return ""
    try:
        raw = base64.b64decode(ciphertext)
        if raw[:8] != b"Salted__":
            return ciphertext
        salt = raw[8:16]
        key, iv = _evp_bytes_to_key(settings.SASS_SECRET_KEY.encode("utf-8"), salt, 32, 16)
        cipher = AES.new(key, AES.MODE_CBC, iv)
        decrypted = unpad(cipher.decrypt(raw[16:]), AES.block_size)
        text = decrypted.decode("utf-8")
        return text or ciphertext
    except Exception:
        return ciphertext
