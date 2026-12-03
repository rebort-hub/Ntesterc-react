# @author: ntesterc
"""多协议运行时：Dubbo 网关、TCP、WebSocket、SQL。"""

from __future__ import annotations

import asyncio
import json
import re
import ssl
import time
from typing import Any
from urllib.parse import urlparse

import httpx


def _norm_headers(headers: Any) -> dict[str, str]:
    if isinstance(headers, dict):
        return {str(k): str(v) for k, v in headers.items()}
    return {}


async def execute_dubbo_request(
    *,
    method: str,
    url_path: str,
    body_content: str | None,
    extra_config: dict[str, Any] | None,
    timeout_sec: float,
    verify_ssl: bool = True,
) -> dict[str, Any]:
    ec = extra_config or {}
    dub = ec.get("dubbo") if isinstance(ec.get("dubbo"), dict) else {}
    mode = str(dub.get("mode") or "gateway_json").lower()
    gateway_url = str(dub.get("gateway_url") or url_path or "").strip()
    body_json: dict[str, Any] | None = None
    if body_content and body_content.strip():
        try:
            parsed = json.loads(body_content)
            body_json = parsed if isinstance(parsed, dict) else {"raw": parsed}
        except json.JSONDecodeError:
            body_json = {"raw": body_content}

    if mode == "telnet":
        host = str(dub.get("host") or "127.0.0.1")
        port = int(dub.get("port") or 20880)
        iface = str(dub.get("interface") or dub.get("service") or "")
        mtd = str(dub.get("method") or "")
        args = dub.get("args") or (body_json or {}).get("args") if body_json else []
        if not isinstance(args, list):
            args = [args]
        if not iface or not mtd:
            raise ValueError("telnet 模式需要 dubbo.interface 与 dubbo.method")

        def _fmt_arg(item: Any) -> str:
            if isinstance(item, str):
                return json.dumps(item, ensure_ascii=False)
            if isinstance(item, (dict, list)):
                return json.dumps(item, ensure_ascii=False)
            return str(item)

        arg_text = ",".join(_fmt_arg(a) for a in args)
        invoke_cmd = f"invoke {iface}.{mtd}({arg_text})\n"
        started = time.perf_counter()
        try:
            reader, writer = await asyncio.wait_for(
                asyncio.open_connection(host, port), timeout=timeout_sec
            )
            writer.write(invoke_cmd.encode("utf-8"))
            await writer.drain()
            raw = await asyncio.wait_for(reader.read(65536), timeout=timeout_sec)
            writer.close()
            try:
                await writer.wait_closed()
            except Exception:
                pass
            text = raw.decode("utf-8", errors="replace").strip()
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            passed = "error" not in text.lower() and "exception" not in text.lower()
            return {
                "request_url": f"telnet://{host}:{port}",
                "request_method": "INVOKE",
                "status_code": 200 if passed else 500,
                "response_body": {"raw": text},
                "response_text": text,
                "duration_ms": elapsed_ms,
                "assert_errors": [] if passed else ["Dubbo telnet 返回异常"],
                "passed": passed,
                "protocol": "dubbo",
                "dubbo_mode": "telnet",
            }
        except Exception as exc:
            elapsed_ms = int((time.perf_counter() - started) * 1000)
            return {
                "request_url": f"telnet://{host}:{port}",
                "request_method": "INVOKE",
                "status_code": None,
                "response_body": None,
                "response_text": "",
                "duration_ms": elapsed_ms,
                "assert_errors": [str(exc)],
                "passed": False,
                "error": str(exc),
                "protocol": "dubbo",
                "dubbo_mode": "telnet",
            }

    if mode == "generic_http":
        if not gateway_url.startswith("http"):
            raise ValueError("generic_http 需要完整 HTTP URL（path 或 extra_config.dubbo.gateway_url）")
        payload = body_json or {}
        started = time.perf_counter()
        async with httpx.AsyncClient(timeout=timeout_sec, verify=verify_ssl) as client:
            resp = await client.request(method.upper() if method else "POST", gateway_url, json=payload)
        elapsed_ms = int((time.perf_counter() - started) * 1000)
        text = resp.text
        try:
            body_obj: Any = resp.json()
        except Exception:
            body_obj = {"raw": text[:5000]}
        passed = resp.status_code < 500
        return {
            "request_url": str(resp.request.url),
            "request_method": method.upper(),
            "status_code": resp.status_code,
            "response_body": body_obj,
            "response_text": text,
            "duration_ms": elapsed_ms,
            "assert_errors": [] if passed else [f"HTTP {resp.status_code}"],
            "passed": passed,
            "protocol": "dubbo",
        }

    if not gateway_url.startswith("http"):
        raise ValueError("Dubbo gateway_json 需要 dubbo.gateway_url 为完整 HTTP(S) 地址")
    iface = str(dub.get("interface") or dub.get("service") or "")
    mtd = str(dub.get("method") or "")
    args = dub.get("args") or (body_json or {}).get("args") or []
    atypes = dub.get("parameter_types") or dub.get("parameterTypes") or (body_json or {}).get("parameterTypes") or []
    payload = {
        "interface": iface,
        "method": mtd,
        "parameterTypes": atypes,
        "args": args,
        "attachments": dub.get("attachments") or {},
    }
    started = time.perf_counter()
    async with httpx.AsyncClient(timeout=timeout_sec, verify=verify_ssl) as client:
        resp = await client.post(gateway_url, json=payload)
    elapsed_ms = int((time.perf_counter() - started) * 1000)
    text = resp.text
    try:
        body_obj = resp.json()
    except Exception:
        body_obj = {"raw": text[:5000]}
    passed = resp.status_code < 500
    return {
        "request_url": str(resp.request.url),
        "request_method": "POST",
        "status_code": resp.status_code,
        "response_body": body_obj,
        "response_text": text,
        "duration_ms": elapsed_ms,
        "assert_errors": [] if passed else [f"HTTP {resp.status_code}"],
        "passed": passed,
        "protocol": "dubbo",
    }


async def execute_tcp_request(
    *,
    url_path: str,
    body_content: str | None,
    extra_config: dict[str, Any] | None,
    timeout_sec: float,
) -> dict[str, Any]:
    ec = extra_config or {}
    tcp_cfg = ec.get("tcp") if isinstance(ec.get("tcp"), dict) else {}
    use_tls = bool(tcp_cfg.get("tls") or tcp_cfg.get("ssl"))
    host = tcp_cfg.get("host")
    port = int(tcp_cfg.get("port") or 0)
    if not host and url_path:
        u = urlparse(url_path if "://" in url_path else f"tcp://{url_path}")
        host = u.hostname
        port = port or (u.port or 0)
    if not host or not port:
        raise ValueError("TCP 需要 host/port（extra_config.tcp 或 tcp://host:port）")

    body_json: dict[str, Any] | None = None
    if body_content and body_content.strip():
        try:
            body_json = json.loads(body_content)
        except json.JSONDecodeError:
            body_json = None

    if body_json and isinstance(body_json.get("hex"), str):
        send_bytes = bytes.fromhex(body_json["hex"].replace(" ", ""))
    elif body_content:
        enc = str(tcp_cfg.get("encoding") or "utf-8")
        send_bytes = body_content.encode(enc)
    else:
        send_bytes = b""

    started = time.perf_counter()
    if use_tls:
        ssl_ctx = ssl.create_default_context()
        reader, writer = await asyncio.wait_for(
            asyncio.open_connection(host, port, ssl=ssl_ctx),
            timeout=min(timeout_sec, 60.0),
        )
    else:
        reader, writer = await asyncio.wait_for(
            asyncio.open_connection(host, port),
            timeout=min(timeout_sec, 60.0),
        )
    try:
        if send_bytes:
            writer.write(send_bytes)
            await writer.drain()
        max_read = int(tcp_cfg.get("max_bytes") or 65536)
        recv_timeout = float(tcp_cfg.get("read_timeout_sec") or timeout_sec)
        data = await asyncio.wait_for(reader.read(max_read), timeout=recv_timeout)
    finally:
        writer.close()
        try:
            await writer.wait_closed()
        except Exception:
            pass
    elapsed_ms = int((time.perf_counter() - started) * 1000)
    enc = str(tcp_cfg.get("encoding") or "utf-8")
    text = data.decode(enc, errors="replace")
    body_obj: Any = {"raw_hex": data.hex(), "text": text}
    return {
        "request_url": f"tcp://{host}:{port}",
        "request_method": "TCP",
        "status_code": 200,
        "response_body": body_obj,
        "response_text": text,
        "duration_ms": elapsed_ms,
        "assert_errors": [],
        "passed": True,
        "protocol": "tcp",
    }


async def execute_websocket_request(
    *,
    url_path: str,
    body_content: str | None,
    extra_config: dict[str, Any] | None,
    timeout_sec: float,
) -> dict[str, Any]:
    import websockets

    ec = extra_config or {}
    ws_cfg = ec.get("websocket") if isinstance(ec.get("websocket"), dict) else ec
    uri = str(ws_cfg.get("uri") or url_path or "").strip()
    if not uri.startswith(("ws://", "wss://")):
        raise ValueError("WebSocket 需要 ws:// 或 wss:// URI")
    headers = _norm_headers(ws_cfg.get("headers") or {})
    body_json: dict[str, Any] | None = None
    if body_content and body_content.strip():
        try:
            body_json = json.loads(body_content)
        except json.JSONDecodeError:
            body_json = {"text": body_content}
    messages: list[str] = []
    if isinstance(body_json, dict) and isinstance(body_json.get("messages"), list):
        messages = [str(m) for m in body_json["messages"]]
    elif isinstance(body_json, dict) and body_json.get("text") is not None:
        messages = [str(body_json["text"])]
    subproto = ws_cfg.get("subprotocols")

    started = time.perf_counter()
    recv_chunks: list[str] = []
    async with websockets.connect(
        uri,
        additional_headers=headers or None,
        subprotocols=subproto if isinstance(subproto, list) else None,
        open_timeout=min(timeout_sec, 60.0),
        close_timeout=5,
    ) as ws:
        for msg in messages:
            await ws.send(msg)
        expect_n = int(ws_cfg.get("expect_messages") or 1)
        for _ in range(max(1, expect_n)):
            try:
                msg = await asyncio.wait_for(
                    ws.recv(), timeout=float(ws_cfg.get("read_timeout_sec") or timeout_sec)
                )
                recv_chunks.append(msg if isinstance(msg, str) else msg.decode("utf-8", errors="replace"))
            except asyncio.TimeoutError:
                break
    elapsed_ms = int((time.perf_counter() - started) * 1000)
    text = "\n".join(recv_chunks)
    body_obj: Any = {"messages": recv_chunks}
    return {
        "request_url": uri,
        "request_method": "WS",
        "status_code": 101,
        "response_body": body_obj,
        "response_text": text,
        "duration_ms": elapsed_ms,
        "assert_errors": [],
        "passed": True,
        "protocol": "websocket",
    }


async def execute_sql_request(
    *,
    body_content: str | None,
    extra_config: dict[str, Any] | None,
    timeout_sec: float,
) -> dict[str, Any]:
    ec = extra_config or {}
    sql_cfg = ec.get("sql") if isinstance(ec.get("sql"), dict) else ec
    dsn = str(sql_cfg.get("dsn") or sql_cfg.get("connection_string") or "").strip()
    sql = (body_content or "").strip() or str(sql_cfg.get("query") or "")
    if not dsn or not sql:
        raise ValueError("SQL 需要 extra_config.sql.dsn 与请求体 SQL")
    allow_write = bool(sql_cfg.get("allow_write", False))
    if not allow_write and not re.match(r"(?is)^\s*(select|show|describe|explain)\b", sql):
        raise ValueError("未开启 allow_write 时仅允许 SELECT/SHOW/DESCRIBE/EXPLAIN")

    started = time.perf_counter()
    parsed = urlparse(dsn.replace("postgresql://", "postgres://", 1))
    scheme = (parsed.scheme or "mysql").lower().replace("postgres", "postgresql")
    rows: list[Any] = []
    col_names: list[str] = []

    if scheme in ("mysql", "mysql+pymysql", "mysql+aiomysql"):
        import aiomysql

        conn = await aiomysql.connect(
            host=parsed.hostname or "127.0.0.1",
            port=parsed.port or 3306,
            user=parsed.username or "",
            password=parsed.password or "",
            db=(parsed.path or "/").lstrip("/").split("?")[0] or "",
            connect_timeout=int(min(timeout_sec, 30)),
        )
        try:
            async with conn.cursor() as cur:
                await cur.execute(sql)
                col_names = [d[0] for d in (cur.description or [])]
                rows = await cur.fetchall()
        finally:
            conn.close()
    elif scheme in ("postgresql", "postgres"):
        import asyncpg

        conn = await asyncpg.connect(
            host=parsed.hostname or "127.0.0.1",
            port=parsed.port or 5432,
            user=parsed.username or "",
            password=parsed.password or "",
            database=(parsed.path or "/").lstrip("/").split("?")[0] or "postgres",
            timeout=min(timeout_sec, 60.0),
        )
        try:
            recs = await conn.fetch(sql)
            if recs:
                col_names = list(recs[0].keys())
                rows = [list(r.values()) for r in recs]
        finally:
            await conn.close()
    else:
        raise ValueError(f"不支持的 SQL DSN: {scheme}")

    elapsed_ms = int((time.perf_counter() - started) * 1000)
    body_obj = {"columns": col_names, "rows": rows[:500], "row_count": len(rows)}
    text = json.dumps(body_obj, ensure_ascii=False, default=str)
    return {
        "request_url": dsn.split("@")[-1],
        "request_method": "SQL",
        "status_code": 200,
        "response_body": body_obj,
        "response_text": text,
        "duration_ms": elapsed_ms,
        "assert_errors": [],
        "passed": True,
        "protocol": "sql",
    }


async def execute_protocol_request(
    *,
    protocol: str,
    method: str,
    base_url: str,
    path: str,
    headers: list | dict | None,
    query_params: list | dict | None,
    body_type: str,
    body_content: str | None,
    timeout_sec: int,
    verify_ssl: bool,
    follow_redirects: bool,
    variables: dict[str, str] | None,
    auth_type: str | None,
    auth_config: dict[str, Any] | None,
    base_url_override: str | None,
    extra_config: dict[str, Any] | None,
) -> dict[str, Any]:
    from ..run_log.http_executor import execute_http_request

    proto = (protocol or "http").lower()
    if proto in ("http", "https"):
        return await execute_http_request(
            method=method,
            base_url=base_url,
            path=path,
            headers=headers,
            query_params=query_params,
            body_type=body_type,
            body_content=body_content,
            timeout_sec=timeout_sec,
            verify_ssl=verify_ssl,
            follow_redirects=follow_redirects,
            variables=variables,
            auth_type=auth_type,
            auth_config=auth_config,
            base_url_override=base_url_override,
        )
    if proto == "dubbo":
        return await execute_dubbo_request(
            method=method,
            url_path=path or base_url_override or "",
            body_content=body_content,
            extra_config=extra_config,
            timeout_sec=float(timeout_sec),
            verify_ssl=verify_ssl,
        )
    if proto == "tcp":
        return await execute_tcp_request(
            url_path=path,
            body_content=body_content,
            extra_config=extra_config,
            timeout_sec=float(timeout_sec),
        )
    if proto in ("websocket", "ws", "wss"):
        return await execute_websocket_request(
            url_path=path,
            body_content=body_content,
            extra_config=extra_config,
            timeout_sec=float(timeout_sec),
        )
    if proto == "sql":
        return await execute_sql_request(
            body_content=body_content,
            extra_config=extra_config,
            timeout_sec=float(timeout_sec),
        )
    raise ValueError(f"不支持的协议: {protocol}")
