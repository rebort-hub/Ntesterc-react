# @author: ntesterc

from __future__ import annotations

from typing import Any

import httpx

from ..base import BaseChannelAdapter, SendPayload, SendResult


class DingtalkAppAdapter(BaseChannelAdapter):
    channel_type = "dingtalk_app"

    async def _get_token(self, app_key: str, app_secret: str) -> str:
        url = "https://oapi.dingtalk.com/gettoken"
        async with httpx.AsyncClient(timeout=15.0, verify=False) as client:
            resp = await client.get(url, params={"appkey": app_key, "appsecret": app_secret})
            data = resp.json()
        if data.get("errcode", 0) != 0:
            raise ValueError(data.get("errmsg", "获取 access_token 失败"))
        token = data.get("access_token")
        if not token:
            raise ValueError("access_token 为空")
        return str(token)

    async def send(self, config: dict[str, Any], payload: SendPayload) -> SendResult:
        app_key = (config.get("app_key") or "").strip()
        app_secret = (config.get("app_secret") or "").strip()
        agent_id = str(config.get("agent_id") or "").strip()
        if not app_key or not app_secret or not agent_id:
            return SendResult(ok=False, error="缺少 app_key / app_secret / agent_id")

        user_ids = payload.recipients or config.get("default_user_ids") or []
        if isinstance(user_ids, str):
            user_ids = [user_ids]
        user_ids = [u.strip() for u in user_ids if u and str(u).strip()]
        if not user_ids:
            return SendResult(ok=False, error="缺少接收人 user_id")

        try:
            token = await self._get_token(app_key, app_secret)
        except Exception as exc:
            return SendResult(ok=False, error=str(exc))

        text = f"{payload.title}\n\n{payload.content}" if payload.title else (payload.content or "")
        body = {
            "agent_id": agent_id,
            "userid_list": ",".join(user_ids),
            "msg": {
                "msgtype": "markdown" if payload.msg_type == "markdown" else "text",
                "text" if payload.msg_type != "markdown" else "markdown": {
                    "content": text,
                    **({"title": payload.title} if payload.msg_type == "markdown" and payload.title else {}),
                },
            },
        }
        url = f"https://oapi.dingtalk.com/topapi/message/corpconversation/asyncsend_v2?access_token={token}"
        async with httpx.AsyncClient(timeout=15.0, verify=False) as client:
            resp = await client.post(url, json=body)
            data = resp.json()
        if data.get("errcode", 0) != 0:
            return SendResult(ok=False, error=str(data.get("errmsg", data)), detail={"response": data})
        return SendResult(ok=True, detail={"response": data})
