# @author: ntesterc
"""Curl / HAR / HTTP 日志解析"""

from __future__ import annotations

import json
import re
import shlex
from typing import Any
from urllib.parse import parse_qsl, urlparse


_CURL_URL_RE = re.compile(r"curl\s+(?:[^'\"\s]+?\s+)*['\"]?(https?://[^\s'\"]+)['\"]?", re.I)
_CURL_METHOD_RE = re.compile(r"-X\s+([A-Z]+)", re.I)
_CURL_HEADER_RE = re.compile(r"-H\s+['\"]([^'\"]+)['\"]", re.I)
_CURL_DATA_RE = re.compile(r"(?:--data-raw|--data|-d)\s+(['\"])(.*?)\1", re.I | re.S)


def parse_curl_command(text: str) -> dict[str, Any]:
    """解析单条 curl 命令为接口草稿。"""
    raw = (text or "").strip()
    if not raw:
        raise ValueError("curl 命令为空")
    normalized = raw.replace("\\\n", " ").replace("\\\r\n", " ")
    method = "GET"
    m_method = _CURL_METHOD_RE.search(normalized)
    if m_method:
        method = m_method.group(1).upper()
    elif re.search(r"(?:--data-raw|--data|-d)\s+", normalized, re.I):
        method = "POST"

    url = ""
    m_url = _CURL_URL_RE.search(normalized)
    if m_url:
        url = m_url.group(1)
    else:
        try:
            parts = shlex.split(normalized)
            for part in parts:
                if part.startswith("http://") or part.startswith("https://"):
                    url = part
                    break
        except ValueError:
            pass
    if not url:
        raise ValueError("无法从 curl 中解析 URL")

    headers: dict[str, str] = {}
    for hm in _CURL_HEADER_RE.finditer(normalized):
        seg = hm.group(1)
        if ":" in seg:
            k, v = seg.split(":", 1)
            headers[k.strip()] = v.strip()

    body = ""
    m_data = _CURL_DATA_RE.search(normalized)
    if m_data:
        body = m_data.group(2)

    parsed = urlparse(url)
    path = parsed.path or "/"
    if parsed.query:
        path = f"{path}?{parsed.query}"
    name = f"{method} {path}"
    body_type = "none"
    if body:
        body_type = "json" if body.strip().startswith(("{", "[")) else "raw"
    return {
        "name": name[:256],
        "method": method,
        "path": path[:512],
        "headers": [{"key": k, "value": v} for k, v in headers.items()],
        "body_type": body_type,
        "body_content": body or None,
    }


def parse_har_document(har: dict[str, Any]) -> list[dict[str, Any]]:
    """解析 HAR 1.x 文档为接口草稿列表。"""
    log = har.get("log") if isinstance(har.get("log"), dict) else har
    entries = log.get("entries") if isinstance(log.get("entries"), list) else []
    drafts: list[dict[str, Any]] = []
    for entry in entries:
        if not isinstance(entry, dict):
            continue
        req = entry.get("request") if isinstance(entry.get("request"), dict) else {}
        method = str(req.get("method") or "GET").upper()
        url = str(req.get("url") or "")
        if not url:
            continue
        parsed = urlparse(url)
        path = parsed.path or "/"
        if parsed.query:
            path = f"{path}?{parsed.query}"
        headers: list[dict[str, str]] = []
        for h in req.get("headers") or []:
            if isinstance(h, dict) and h.get("name"):
                headers.append({"key": str(h["name"]), "value": str(h.get("value") or "")})
        body_text = ""
        post = req.get("postData") if isinstance(req.get("postData"), dict) else {}
        if post.get("text"):
            body_text = str(post["text"])
        mime = str(post.get("mimeType") or "")
        body_type = "none"
        if body_text:
            body_type = "json" if "json" in mime or body_text.strip().startswith(("{", "[")) else "raw"
        drafts.append(
            {
                "name": f"{method} {path}"[:256],
                "method": method,
                "path": path[:512],
                "headers": headers,
                "body_type": body_type,
                "body_content": body_text or None,
            }
        )
    if not drafts:
        raise ValueError("HAR 中未找到有效请求条目")
    return drafts


_NGINX_LOG_RE = re.compile(
    r'^(?P<ip>\S+)\s+\S+\s+\S+\s+\[(?P<time>[^\]]+)\]\s+"(?P<req>[^"]+)"\s+(?P<status>\d+)\s+'
)


def parse_http_access_log_line(line: str) -> dict[str, Any] | None:
    """解析 Nginx/Apache 合并日志格式的一行。"""
    line = (line or "").strip()
    if not line:
        return None
    m = _NGINX_LOG_RE.match(line)
    if not m:
        return None
    req_part = m.group("req")
    parts = req_part.split()
    if len(parts) < 2:
        return None
    method = parts[0].upper()
    url = parts[1]
    parsed = urlparse(url)
    path = parsed.path or "/"
    if parsed.query:
        path = f"{path}?{parsed.query}"
    return {
        "name": f"{method} {path}"[:256],
        "method": method,
        "path": path[:512],
        "headers": [],
        "body_type": "none",
        "body_content": None,
        "status_code": int(m.group("status")),
    }


def parse_http_log_payload(payload: Any) -> list[dict[str, Any]]:
    """
    解析 HTTP 日志导入数据：
    - JSON 数组（Soso 插件格式：method/uri/url/headers/body）
    - 纯文本 Nginx 访问日志（每行一条）
    """
    drafts: list[dict[str, Any]] = []
    if isinstance(payload, list):
        for row in payload:
            if not isinstance(row, dict):
                continue
            method = str(row.get("method") or "GET").upper()
            path = str(row.get("uri") or row.get("path") or row.get("url_path") or "/")
            url = str(row.get("url") or "")
            if url and (url.startswith("http://") or url.startswith("https://")):
                parsed = urlparse(url)
                path = parsed.path or path
                if parsed.query and "?" not in path:
                    path = f"{path}?{parsed.query}"
            headers = row.get("headers")
            header_rows: list[dict[str, str]] = []
            if isinstance(headers, dict):
                header_rows = [{"key": str(k), "value": str(v)} for k, v in headers.items()]
            elif isinstance(headers, list):
                for h in headers:
                    if isinstance(h, dict) and h.get("key"):
                        header_rows.append({"key": str(h["key"]), "value": str(h.get("value") or "")})
            body = row.get("body") or row.get("body_content") or row.get("request_body")
            body_text = "" if body is None else str(body)
            body_type = "none"
            if body_text:
                body_type = "json" if body_text.strip().startswith(("{", "[")) else "raw"
            drafts.append(
                {
                    "name": str(row.get("title") or row.get("name") or f"{method} {path}")[:256],
                    "method": method,
                    "path": path[:512],
                    "headers": header_rows,
                    "body_type": body_type,
                    "body_content": body_text or None,
                }
            )
        return drafts

    if isinstance(payload, str):
        for line in payload.splitlines():
            one = parse_http_access_log_line(line)
            if one:
                drafts.append(one)
        return drafts

    if isinstance(payload, dict) and isinstance(payload.get("entries"), list):
        return parse_har_document(payload)

    raise ValueError("不支持的日志格式，请使用 JSON 数组或 Nginx 访问日志文本")


def parse_dubbo_log_payload(payload: Any) -> list[dict[str, Any]]:
    """解析 Dubbo 调用日志（JSON 数组）为 Dubbo 接口草稿。"""
    if not isinstance(payload, list):
        raise ValueError("Dubbo 日志须为 JSON 数组")
    drafts: list[dict[str, Any]] = []
    for row in payload:
        if not isinstance(row, dict):
            continue
        interface = str(row.get("interface") or row.get("service") or "")
        method = str(row.get("method") or row.get("dubbo_method") or "")
        if not interface or not method:
            continue
        gateway = str(row.get("gateway_url") or row.get("url") or "http://127.0.0.1:8080/dubbo/invoke")
        args = row.get("args") or row.get("parameters") or []
        param_types = row.get("parameterTypes") or row.get("parameter_types") or []
        name = str(row.get("name") or f"Dubbo {interface}.{method}")
        drafts.append(
            {
                "name": name[:256],
                "method": "POST",
                "path": "/",
                "protocol": "dubbo",
                "body_type": "json",
                "body_content": json.dumps({"interface": interface, "method": method, "args": args}, ensure_ascii=False),
                "extra_config": {
                    "dubbo": {
                        "mode": "gateway_json",
                        "gateway_url": gateway,
                        "interface": interface,
                        "method": method,
                        "parameterTypes": param_types,
                        "args": args,
                    }
                },
            }
        )
    if not drafts:
        raise ValueError("Dubbo 日志中未解析到有效条目")
    return drafts
