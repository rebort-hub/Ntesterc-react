# -*- coding: utf-8 -*-
# @author: ntesterc
"""远程驱动接入：Appium Server、鸿蒙 AiTest（uitest）端点、Hypium 网关。"""

from __future__ import annotations

import asyncio
import socket
from enum import Enum
from typing import Any
from urllib.parse import urlparse

import httpx

from app.ntesterc_core.ntesterc_exceptions import CustomException

from .execution_engines import parse_device_extra


class AppDriverTransport(str, Enum):
    APPIUM_SERVER = "appium_server"
    AITEST = "aitest"
    HYPIUM_GATEWAY = "hypium_gateway"
    HYPIUM_LOCAL = "hypium_local"


def normalize_http_base(url: str, default_port: int | None = None) -> str:
    raw = (url or "").strip()
    if not raw:
        raise CustomException(msg="服务地址不能为空")
    if not raw.startswith(("http://", "https://")):
        raw = f"http://{raw}"
    parsed = urlparse(raw)
    if not parsed.hostname:
        raise CustomException(msg="服务地址格式无效")
    scheme = parsed.scheme or "http"
    host = parsed.hostname
    port = parsed.port or default_port
    if port:
        return f"{scheme}://{host}:{port}"
    return f"{scheme}://{host}"


def resolve_driver_transport(extra: dict[str, Any], *, engine: str | None = None) -> AppDriverTransport:
    raw = (
        extra.get("driverTransport")
        or extra.get("driver_transport")
        or ""
    ).strip().lower()
    if raw:
        try:
            return AppDriverTransport(raw)
        except ValueError:
            pass
    eng = (engine or extra.get("executionEngine") or extra.get("execution_engine") or "").strip().lower()
    if eng == "hypium":
        if extra.get("hypiumServer") or extra.get("hypium_server"):
            return AppDriverTransport.HYPIUM_GATEWAY
        return AppDriverTransport.HYPIUM_LOCAL
    if eng in ("appium", "ios"):
        return AppDriverTransport.APPIUM_SERVER
    if extra.get("aitestServer") or extra.get("aitest_server"):
        return AppDriverTransport.AITEST
    return AppDriverTransport.APPIUM_SERVER


def resolve_appium_server_url(device: Any | None, extra: dict[str, Any] | None = None) -> str:
    ex = extra if extra is not None else parse_device_extra(device)
    url = (
        ex.get("appiumServer")
        or ex.get("appium_server")
        or getattr(device, "host", None)
    )
    if url and str(url).strip() and not str(url).startswith("http"):
        port = ex.get("appiumPort") or ex.get("appium_port") or getattr(device, "port", None) or 4723
        url = f"http://{url}:{port}"
    base = normalize_http_base(str(url or "http://127.0.0.1:4723"), default_port=4723)
    return base.rstrip("/")


def resolve_aitest_endpoint(extra: dict[str, Any]) -> tuple[str, int]:
    raw = str(extra.get("aitestServer") or extra.get("aitest_server") or "").strip()
    if not raw:
        raise CustomException(msg="请配置 AiTest 端点（如 192.168.1.10:8012）")
    if raw.startswith("http://") or raw.startswith("https://"):
        parsed = urlparse(raw)
        host = parsed.hostname or "127.0.0.1"
        port = parsed.port or 8012
        return host, int(port)
    if ":" in raw:
        host, port_s = raw.rsplit(":", 1)
        return host.strip(), int(port_s.strip())
    return raw, 8012


def resolve_hypium_gateway_url(extra: dict[str, Any]) -> str | None:
    raw = str(extra.get("hypiumServer") or extra.get("hypium_server") or "").strip()
    if not raw:
        return None
    return normalize_http_base(raw, default_port=8001).rstrip("/")


async def probe_appium_server(server_url: str, timeout: float = 8.0) -> dict[str, Any]:
    base = normalize_http_base(server_url, default_port=4723).rstrip("/")
    status_url = f"{base}/status"
    try:
        async with httpx.AsyncClient(timeout=timeout) as client:
            resp = await client.get(status_url)
            body: Any = resp.json() if resp.headers.get("content-type", "").startswith("application/json") else resp.text
            ok = resp.status_code < 500
            if isinstance(body, dict):
                ready = body.get("value", {}).get("ready") if isinstance(body.get("value"), dict) else body.get("ready")
                if ready is False:
                    ok = False
            return {
                "ok": ok,
                "transport": AppDriverTransport.APPIUM_SERVER.value,
                "endpoint": base,
                "status_code": resp.status_code,
                "message": "Appium Server 可达" if ok else f"Appium 响应异常 HTTP {resp.status_code}",
                "detail": body,
            }
    except httpx.HTTPError as exc:
        return {
            "ok": False,
            "transport": AppDriverTransport.APPIUM_SERVER.value,
            "endpoint": base,
            "message": f"无法连接 Appium Server: {exc}",
        }


async def probe_aitest_endpoint(host: str, port: int, timeout: float = 5.0) -> dict[str, Any]:
    def _tcp() -> tuple[bool, str]:
        sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        sock.settimeout(timeout)
        try:
            sock.connect((host, port))
            return True, f"AiTest / uitest 端口可连接 ({host}:{port})"
        except OSError as exc:
            return False, f"无法连接 AiTest 端点 {host}:{port}: {exc}"
        finally:
            sock.close()

    ok, message = await asyncio.to_thread(_tcp)
    return {
        "ok": ok,
        "transport": AppDriverTransport.AITEST.value,
        "endpoint": f"{host}:{port}",
        "message": message,
    }


async def probe_hypium_gateway(gateway_url: str, timeout: float = 8.0) -> dict[str, Any]:
    base = normalize_http_base(gateway_url, default_port=8001).rstrip("/")
    paths = ("/health", "/mcp/health", "/")
    last_err = ""
    async with httpx.AsyncClient(timeout=timeout) as client:
        for path in paths:
            url = f"{base}{path}"
            try:
                resp = await client.get(url)
                if resp.status_code < 500:
                    return {
                        "ok": True,
                        "transport": AppDriverTransport.HYPIUM_GATEWAY.value,
                        "endpoint": base,
                        "status_code": resp.status_code,
                        "message": "Hypium 网关 HTTP 可达",
                        "detail": resp.text[:500],
                    }
                last_err = f"HTTP {resp.status_code}"
            except httpx.HTTPError as exc:
                last_err = str(exc)
    return {
        "ok": False,
        "transport": AppDriverTransport.HYPIUM_GATEWAY.value,
        "endpoint": base,
        "message": f"无法连接 Hypium 网关: {last_err}",
    }


async def probe_hypium_local() -> dict[str, Any]:
    def _import() -> tuple[bool, str]:
        try:
            import hypium  # noqa: F401

            return True, "本机已安装 hypium 包"
        except ImportError:
            return False, "后端未安装 hypium，请在执行节点安装: pip install hypium"

    ok, message = await asyncio.to_thread(_import)
    return {
        "ok": ok,
        "transport": AppDriverTransport.HYPIUM_LOCAL.value,
        "message": message,
    }


async def probe_driver_for_extra(extra: dict[str, Any], *, platform: str, engine: str | None = None) -> dict[str, Any]:
    transport = resolve_driver_transport(extra, engine=engine)
    if transport == AppDriverTransport.APPIUM_SERVER:
        return await probe_appium_server(resolve_appium_server_url(None, extra))
    if transport == AppDriverTransport.AITEST:
        host, port = resolve_aitest_endpoint(extra)
        return await probe_aitest_endpoint(host, port)
    if transport == AppDriverTransport.HYPIUM_GATEWAY:
        url = resolve_hypium_gateway_url(extra)
        if not url:
            return {"ok": False, "message": "请配置 Hypium 网关地址"}
        return await probe_hypium_gateway(url)
    if platform != "harmonyos":
        return {"ok": False, "message": "Hypium 本地模式仅适用于鸿蒙平台"}
    return await probe_hypium_local()
