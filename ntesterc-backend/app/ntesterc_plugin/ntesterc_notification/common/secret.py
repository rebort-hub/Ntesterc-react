# @author: ntesterc

from __future__ import annotations

import base64
import hashlib
import json
from typing import Any

from app.ntesterc_config.ntesterc_setting import settings


def _fernet():
    from cryptography.fernet import Fernet

    digest = hashlib.sha256(settings.SECRET_KEY.encode("utf-8")).digest()
    key = base64.urlsafe_b64encode(digest)
    return Fernet(key)


def encrypt_config(config: dict[str, Any]) -> str:
    raw = json.dumps(config, ensure_ascii=False)
    return _fernet().encrypt(raw.encode("utf-8")).decode("utf-8")


def decrypt_config(cipher: str | None) -> dict[str, Any]:
    if not cipher:
        return {}
    raw = _fernet().decrypt(cipher.encode("utf-8")).decode("utf-8")
    data = json.loads(raw)
    return data if isinstance(data, dict) else {}
