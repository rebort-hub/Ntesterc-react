# @author: ntesterc

"""OpenAPI 解析与测试用例生成引擎。"""

from __future__ import annotations

import json
import os
import textwrap
import urllib.request
from datetime import datetime
from pathlib import Path
from typing import Any

import yaml

from .pytest_engine import resolve_test_dir

_HTTP_METHODS = frozenset({"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"})


def _normalize_method(method: str) -> str:
    return str(method or "").upper()


def _endpoint_in_scope(
    path: str,
    method: str,
    details: dict[str, Any],
    *,
    path_prefix: str | None = None,
    path_exact: str | None = None,
    methods: list[str] | None = None,
    tags: list[str] | None = None,
    scope_endpoints: list[dict[str, str]] | None = None,
) -> bool:
    method_u = _normalize_method(method)
    if method_u not in _HTTP_METHODS - {"OPTIONS"}:
        return False
    if scope_endpoints:
        return any(
            str(item.get("path") or "") == path
            and _normalize_method(str(item.get("method") or "")) == method_u
            for item in scope_endpoints
        )
    if path_exact and path != path_exact:
        return False
    if path_prefix and not path.startswith(path_prefix):
        return False
    if methods and method_u not in {_normalize_method(m) for m in methods}:
        return False
    if tags:
        ep_tags = details.get("tags") or []
        if not any(tag in ep_tags for tag in tags):
            return False
    return True


def _iter_spec_endpoints(spec: dict[str, Any]):
    for path, methods in (spec.get("paths") or {}).items():
        if not methods or not isinstance(methods, dict):
            continue
        for method, details in methods.items():
            if not isinstance(details, dict):
                continue
            if _normalize_method(method) not in _HTTP_METHODS:
                continue
            yield path, method, details


def _count_scoped_endpoints(
    spec: dict[str, Any],
    *,
    path_prefix: str | None = None,
    path_exact: str | None = None,
    methods: list[str] | None = None,
    tags: list[str] | None = None,
    scope_endpoints: list[dict[str, str]] | None = None,
) -> int:
    count = 0
    for path, method, details in _iter_spec_endpoints(spec):
        if _endpoint_in_scope(
            path,
            method,
            details,
            path_prefix=path_prefix,
            path_exact=path_exact,
            methods=methods,
            tags=tags,
            scope_endpoints=scope_endpoints,
        ):
            count += 1
    return count


def _load_spec_content(spec_path: str) -> str:
    if spec_path.startswith(("http://", "https://")):
        with urllib.request.urlopen(spec_path, timeout=30) as resp:
            return resp.read().decode("utf-8")
    with open(spec_path, "r", encoding="utf-8") as f:
        return f.read()


def _parse_spec_dict(content: str) -> dict[str, Any]:
    return json.loads(content) if content.strip().startswith("{") else yaml.safe_load(content)


def parse_openapi_spec(spec_path: str) -> dict[str, Any]:
    try:
        content = _load_spec_content(spec_path)
        spec = _parse_spec_dict(content)
        endpoints: list[dict[str, Any]] = []
        for path, methods in (spec.get("paths") or {}).items():
            if not methods:
                continue
            for method, details in methods.items():
                if method.upper() not in ("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"):
                    continue
                endpoint: dict[str, Any] = {
                    "path": path,
                    "method": method.upper(),
                    "summary": details.get("summary", ""),
                    "description": (details.get("description", "") or "")[:200],
                    "tags": details.get("tags", []),
                    "parameters": [],
                    "request_body": None,
                    "responses": {},
                }
                for param in details.get("parameters", []):
                    endpoint["parameters"].append({
                        "name": param.get("name"),
                        "in": param.get("in"),
                        "required": param.get("required", False),
                        "type": param.get("schema", {}).get("type", "string") if param.get("schema") else "string",
                        "description": (param.get("description", "") or "")[:100],
                    })
                if "requestBody" in details:
                    body_content = details["requestBody"].get("content", {})
                    if "application/json" in body_content:
                        schema = body_content["application/json"].get("schema", {})
                        endpoint["request_body"] = {
                            "required": details["requestBody"].get("required", False),
                            "schema_ref": schema.get("$ref", "").split("/")[-1] if "$ref" in schema else "",
                            "properties": list(schema.get("properties", {}).keys()) if "properties" in schema else [],
                        }
                for status, resp in details.get("responses", {}).items():
                    resp_content = resp.get("content", {})
                    ref = ""
                    if "application/json" in resp_content:
                        schema = resp_content["application/json"].get("schema", {})
                        ref = schema.get("$ref", "").split("/")[-1] if "$ref" in schema else ""
                    endpoint["responses"][status] = {
                        "description": (resp.get("description", "") or "")[:100],
                        "schema_ref": ref,
                    }
                endpoints.append(endpoint)
        return {
            "title": spec.get("info", {}).get("title", "Unknown"),
            "version": spec.get("info", {}).get("version", "0.0.0"),
            "openapi_version": spec.get("openapi", spec.get("swagger", "unknown")),
            "base_url": spec.get("servers", [{}])[0].get("url", "") if "servers" in spec else "",
            "endpoint_count": len(endpoints),
            "endpoints": endpoints,
        }
    except Exception as exc:
        return {"error": f"Failed to parse OpenAPI spec: {exc}"}


def generate_api_test_cases(
    spec_path: str,
    include_positive: bool = True,
    include_negative: bool = True,
    include_boundary: bool = True,
    *,
    path_prefix: str | None = None,
    path_exact: str | None = None,
    methods: list[str] | None = None,
    tags: list[str] | None = None,
    scope_endpoints: list[dict[str, str]] | None = None,
    max_endpoints: int | None = None,
) -> dict[str, Any]:
    try:
        content = _load_spec_content(spec_path)
        spec = _parse_spec_dict(content)
        has_scope = any([path_prefix, path_exact, methods, tags, scope_endpoints])
        endpoint_limit = max_endpoints if max_endpoints is not None else (500 if has_scope else None)
        matched_count = _count_scoped_endpoints(
            spec,
            path_prefix=path_prefix,
            path_exact=path_exact,
            methods=methods,
            tags=tags,
            scope_endpoints=scope_endpoints,
        )
        if matched_count == 0:
            return {
                "error": "未匹配到任何接口，请检查测试范围（路径/方法/模块/指定接口）是否正确。",
                "endpoint_count": 0,
            }
        if endpoint_limit is not None and matched_count > endpoint_limit:
            return {
                "error": (
                    f"匹配到 {matched_count} 个接口，超过单次生成上限 {endpoint_limit}。"
                    "请缩小测试范围：选择指定模块/接口，或设置 path_prefix / tags 过滤。"
                ),
                "endpoint_count": matched_count,
                "max_endpoints": endpoint_limit,
            }

        test_cases: list[dict[str, Any]] = []
        case_id = 0
        for path, method, details in _iter_spec_endpoints(spec):
            if not _endpoint_in_scope(
                path,
                method,
                details,
                path_prefix=path_prefix,
                path_exact=path_exact,
                methods=methods,
                tags=tags,
                scope_endpoints=scope_endpoints,
            ):
                continue
            tag = details.get("tags", ["General"])[0] if details.get("tags") else "General"
            has_body = "requestBody" in details
            method_name = _normalize_method(method)
            if include_positive:
                case_id += 1
                status_ok = "201" if method_name in ("POST", "PUT", "PATCH") else "200"
                test_cases.append({
                    "id": f"TC-{case_id:03d}",
                    "title": f"[{tag}] {method_name} {path} - 正常请求",
                    "priority": "high",
                    "category": "positive",
                    "preconditions": ["API 服务正常运行", "有效的认证凭据"],
                    "steps": [{
                        "type": "request",
                        "method": method_name,
                        "path": path,
                        "description": f"发送正常的 {method_name} 请求到 {path}",
                        "headers": {"Content-Type": "application/json"},
                        "body": "{}" if has_body else None,
                        "expected_status": status_ok,
                        "expected": f"响应状态码 {status_ok}",
                    }],
                    "expected_result": f"API 返回 {status_ok}，响应数据正确",
                    "tags": [tag, method_name],
                })
            if include_negative:
                case_id += 1
                test_cases.append({
                    "id": f"TC-{case_id:03d}",
                    "title": f"[{tag}] {method_name} {path} - 无认证请求",
                    "priority": "high",
                    "category": "negative",
                    "preconditions": [],
                    "steps": [{
                        "type": "request",
                        "method": method_name,
                        "path": path,
                        "description": f"发送不带认证的 {method_name} 请求",
                        "headers": {},
                        "expected_status": "401",
                        "expected": "响应状态码 401",
                    }],
                    "expected_result": "API 返回 401 Unauthorized",
                    "tags": [tag, method_name],
                })
                if has_body:
                    case_id += 1
                    test_cases.append({
                        "id": f"TC-{case_id:03d}",
                        "title": f"[{tag}] {method_name} {path} - 缺少必填字段",
                        "priority": "medium",
                        "category": "negative",
                        "preconditions": [],
                        "steps": [{
                            "type": "request",
                            "method": method_name,
                            "path": path,
                            "description": "发送空 body 的请求",
                            "headers": {"Content-Type": "application/json"},
                            "body": "{}",
                            "expected_status": "400|422",
                            "expected": "响应状态码 400 或 422",
                        }],
                        "expected_result": "API 返回验证错误",
                        "tags": [tag, method_name],
                    })
            if include_boundary and has_body:
                case_id += 1
                test_cases.append({
                    "id": f"TC-{case_id:03d}",
                    "title": f"[{tag}] {method_name} {path} - 边界值测试",
                    "priority": "low",
                    "category": "boundary",
                    "preconditions": [],
                    "steps": [{
                        "type": "request",
                        "method": method_name,
                        "path": path,
                        "description": "发送超长/特殊字符的请求",
                        "headers": {"Content-Type": "application/json"},
                        "body": '{"name": "<script>alert(1)</script>", "description": "' + "A" * 10000 + '"}',
                        "expected_status": "400|422",
                        "expected": "API 应拒绝或处理异常输入",
                    }],
                    "expected_result": "API 正确处理边界输入，不崩溃",
                    "tags": [tag, method_name],
                })
        return {
            "spec_title": spec.get("info", {}).get("title", "Unknown"),
            "spec_version": spec.get("info", {}).get("version", "0.0.0"),
            "endpoint_count": matched_count,
            "total_cases": len(test_cases),
            "test_cases": test_cases,
        }
    except Exception as exc:
        return {"error": f"Failed to generate test cases: {exc}"}


def generate_pytest_script(
    test_cases_data: dict[str, Any] | str,
    base_url: str = "http://localhost:8000",
    output_file: str = "",
    project_id: int | None = None,
) -> dict[str, Any]:
    try:
        data = json.loads(test_cases_data) if isinstance(test_cases_data, str) else test_cases_data
        cases = data.get("test_cases", [])
        if not cases:
            return {"error": "No test cases provided"}

        grouped: dict[str, list[dict[str, Any]]] = {}
        for case in cases:
            tag = case.get("tags", ["General"])[0]
            grouped.setdefault(tag, []).append(case)

        script = textwrap.dedent(f'''\
        """Auto-generated API test suite — {data.get("spec_title", "API")} v{data.get("spec_version", "1.0")}

        Generated: {datetime.now().isoformat()}
        Base URL: {base_url}
        Total test cases: {len(cases)}
        """

        import pytest
        import requests
        import json

        BASE_URL = "{base_url}"


        @pytest.fixture(scope="session")
        def api_session():
            session = requests.Session()
            session.headers.update({{"Content-Type": "application/json"}})
            yield session
            session.close()


        def _request(session, method, path, body=None, headers=None):
            url = f"{{BASE_URL}}{{path}}"
            kwargs = {{"timeout": 10}}
            if headers:
                kwargs["headers"] = headers
            if body is not None:
                kwargs["json"] = json.loads(body) if isinstance(body, str) else body
            return session.request(method, url, **kwargs)


        def _parse_status(expected: str):
            return [int(s) for s in expected.split("|")]

        ''')

        for tag, group in grouped.items():
            script += f"\n\n# ═══════════════ {tag} ═══════════════\n"
            for tc in group:
                steps = tc.get("steps", [])
                req_step = next((s for s in steps if s.get("type") == "request"), None)
                if not req_step:
                    continue
                func_name = tc["id"].lower().replace("-", "_")
                script += f'''
@pytest.mark.{tc.get("category", "positive")}
def test_{func_name}(api_session):
    """{tc["title"]}"""
    resp = _request(
        api_session,
        "{req_step.get("method", "GET")}",
        "{req_step.get("path", "/")}",
        body={json.dumps(req_step.get("body"))},
        headers={json.dumps(req_step.get("headers"))},
    )
    expected = _parse_status("{req_step.get("expected_status", "200")}")
    assert resp.status_code in expected, (
        f"Expected status {{expected}}, got {{resp.status_code}}: {{resp.text[:500]}}"
    )
'''

        if not output_file:
            out_dir = resolve_test_dir(project_id)
            out_dir.mkdir(parents=True, exist_ok=True)
            slug = str(data.get("spec_title", "api")).lower().replace(" ", "_")
            output_file = str(out_dir / f"test_{slug}.py")

        Path(output_file).parent.mkdir(parents=True, exist_ok=True)
        with open(output_file, "w", encoding="utf-8") as f:
            f.write(script)

        return {
            "output_file": output_file,
            "script_content": script,
            "total_cases": len(cases),
            "groups": list(grouped.keys()),
            "message": f"Generated {len(cases)} test cases in {output_file}",
        }
    except Exception as exc:
        return {"error": f"Failed to generate pytest script: {exc}"}
