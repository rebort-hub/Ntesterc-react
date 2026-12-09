# @author: ntesterc

from __future__ import annotations

import base64
import hashlib
import hmac
import time
import urllib.parse
from typing import Any

import httpx


async def post_json(url: str, body: dict[str, Any], *, timeout: float = 15.0) -> tuple[int, dict[str, Any] | str]:
    async with httpx.AsyncClient(timeout=timeout, verify=False) as client:
        resp = await client.post(url, json=body)
        try:
            data = resp.json()
        except Exception:
            data = resp.text
        return resp.status_code, data if isinstance(data, dict) else {"raw": data}


def dingtalk_sign(webhook_url: str, secret: str) -> str:
    timestamp = str(round(time.time() * 1000))
    string_to_sign = f"{timestamp}\n{secret}"
    hmac_code = hmac.new(secret.encode("utf-8"), string_to_sign.encode("utf-8"), digestmod=hashlib.sha256).digest()
    sign = urllib.parse.quote_plus(base64.b64encode(hmac_code))
    sep = "&" if "?" in webhook_url else "?"
    return f"{webhook_url}{sep}timestamp={timestamp}&sign={sign}"


def feishu_sign(secret: str) -> tuple[str, str]:
    timestamp = str(int(time.time()))
    string_to_sign = f"{timestamp}\n{secret}"
    hmac_code = hmac.new(string_to_sign.encode("utf-8"), digestmod=hashlib.sha256).digest()
    sign = base64.b64encode(hmac_code).decode("utf-8")
    return timestamp, sign
