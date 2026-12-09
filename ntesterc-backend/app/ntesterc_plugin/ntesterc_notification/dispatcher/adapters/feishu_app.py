# @author: ntesterc

from __future__ import annotations

from typing import Any

import httpx

from ..base import BaseChannelAdapter, SendPayload, SendResult


class FeishuAppAdapter(BaseChannelAdapter):
    channel_type = "feishu_app"

    async def _get_tenant_token(self, app_id: str, app_secret: str) -> str:
        url = "https://open.feishu.cn/open-apis/auth/v3/tenant_access_token/internal"
        async with httpx.AsyncClient(timeout=15.0, verify=False) as client:
            resp = await client.post(url, json={"app_id": app_id, "app_secret": app_secret})
            data = resp.json()
        if data.get("code", 0) != 0:
            raise ValueError(data.get("msg", "获取 tenant_access_token 失败"))
        token = data.get("tenant_access_token")
        if not token:
            raise ValueError("tenant_access_token 为空")
        return str(token)

    async def send(self, config: dict[str, Any], payload: SendPayload) -> SendResult:
        app_id = (config.get("app_id") or "").strip()
        app_secret = (config.get("app_secret") or "").strip()
        if not app_id or not app_secret:
            return SendResult(ok=False, error="缺少 app_id / app_secret")

        receive_id = (payload.recipients[0] if payload.recipients else None) or config.get("receive_id")
        receive_id = str(receive_id or "").strip()
        if not receive_id:
            return SendResult(ok=False, error="缺少 receive_id / recipients")

        receive_id_type = (config.get("receive_id_type") or "user_id").strip()
        try:
            token = await self._get_tenant_token(app_id, app_secret)
        except Exception as exc:
            return SendResult(ok=False, error=str(exc))

        text = f"{payload.title}\n{payload.content}" if payload.title else (payload.content or "")
        if payload.msg_type == "html":
            msg_type = "post"
            content = {
                "zh_cn": {
                    "title": payload.title or "通知",
                    "content": [[{"tag": "text", "text": payload.content or ""}]],
                }
            }
        elif payload.msg_type == "markdown":
            msg_type = "post"
            content = {
                "zh_cn": {
                    "title": payload.title or "通知",
                    "content": [[{"tag": "text", "text": text}]],
                }
            }
        else:
            msg_type = "text"
            content = text

        import json

        content_str = json.dumps({"text": text}, ensure_ascii=False) if msg_type == "text" else json.dumps(content, ensure_ascii=False)
        body = {
            "receive_id": receive_id,
            "msg_type": msg_type,
            "content": content_str,
        }
        url = "https://open.feishu.cn/open-apis/im/v1/messages"
        headers = {"Authorization": f"Bearer {token}"}
        async with httpx.AsyncClient(timeout=15.0, verify=False) as client:
            resp = await client.post(url, headers=headers, params={"receive_id_type": receive_id_type}, json=body)
            data = resp.json()
        if data.get("code", 0) != 0:
            return SendResult(ok=False, error=str(data.get("msg", data)), detail={"response": data})
        return SendResult(ok=True, detail={"response": data})
