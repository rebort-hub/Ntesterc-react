# @author: ntesterc

"""AI 工作台服务"""

from __future__ import annotations

import json
import re
import time
import uuid
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..collection.crud import ApiAutoCollectionCRUD
from ..collection.schema import ApiAutoCollectionUpdateSchema
from ..folder.crud import ApiAutoFolderCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..request.schema import ApiAutoRequestOutSchema, ApiAutoRequestUpdateSchema
from ..run_log.crud import ApiAutoRunLogCRUD
from ..run_log.schema import ApiAutoRunLogQueryParam
from ..test_case.crud import ApiAutoTestCaseCRUD
from ..test_case.schema import ApiAutoTestCaseCreateSchema, ApiAutoTestCaseOutSchema, ApiAutoTestCaseUpdateSchema
from .engine.openapi_engine import generate_api_test_cases, parse_openapi_spec
from .schema import (
    ApiAutoAiAdoptCasesSchema,
    ApiAutoAiApplyAssertionsSchema,
    ApiAutoAiApplyRepairPatchSchema,
    ApiAutoAiGenerateAssertionsSchema,
    ApiAutoAiGenerateCasesSchema,
    ApiAutoAiGenerateRepairPatchSchema,
)
from .service import ApiAutoAiOrchestrationService


_CATEGORY_LABELS = {
    "positive": "正常",
    "negative": "异常",
    "boundary": "边界",
    "security": "安全",
    "performance": "性能",
}

_PRIORITY_MAP = {"high": "P0", "medium": "P1", "low": "P2"}


def _parse_json_body(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str) and raw.strip():
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}
    return {}


def _priority_label(value: str) -> str:
    return _PRIORITY_MAP.get(str(value).lower(), "P2")


def _case_type_label(category: str) -> str:
    return _CATEGORY_LABELS.get(str(category).lower(), category or "其他")


def _parse_status_code(expected: Any) -> int:
    text = str(expected or "200")
    match = re.search(r"\d{3}", text)
    return int(match.group()) if match else 200


def _normalize_engine_case(
    raw: dict[str, Any],
    *,
    request_id: int | None = None,
    adopted: bool = False,
) -> dict[str, Any]:
    steps = raw.get("steps") if isinstance(raw.get("steps"), list) else []
    step = steps[0] if steps and isinstance(steps[0], dict) else {}
    headers = step.get("headers") if isinstance(step.get("headers"), dict) else {}
    body = _parse_json_body(step.get("body"))
    category = str(raw.get("category") or "positive")
    return {
        "id": str(raw.get("id") or f"gen-{uuid.uuid4().hex[:8]}"),
        "name": str(raw.get("title") or raw.get("name") or "未命名用例"),
        "caseType": _case_type_label(category),
        "category": str(raw.get("tags", ["通用"])[0] if raw.get("tags") else category),
        "priority": _priority_label(str(raw.get("priority") or "medium")),
        "status": "已采纳" if adopted else "待审核",
        "method": str(step.get("method") or raw.get("method") or "GET").upper(),
        "path": str(step.get("path") or raw.get("path") or "/"),
        "headers": headers,
        "body": body,
        "expectedStatus": _parse_status_code(step.get("expected_status")),
        "assertion": str(step.get("expected") or raw.get("expected_result") or ""),
        "request_id": request_id,
        "source": raw,
    }


def _extract_execution_logs(row: Any) -> list[dict[str, str]]:
    """从执行记录提取多行日志（错误信息、断言失败、响应摘要）。"""
    time_str = str(row.created_time) if row.created_time else ""
    logs: list[dict[str, str]] = []

    target = row.target_name or row.target_id or "—"
    logs.append({
        "time": time_str,
        "level": "INFO",
        "msg": f"执行类型: {row.run_type} · 目标: {target} · 状态: {row.run_status}",
    })

    if row.duration_ms is not None:
        logs.append({"time": time_str, "level": "INFO", "msg": f"耗时: {row.duration_ms} ms"})

    req = row.request_snapshot if isinstance(row.request_snapshot, dict) else {}
    if req:
        method = str(req.get("method") or "GET").upper()
        path = str(req.get("path") or req.get("url") or "/")
        logs.append({"time": time_str, "level": "INFO", "msg": f"请求: {method} {path}"})

    resp = row.response_snapshot if isinstance(row.response_snapshot, dict) else {}
    if resp:
        status = resp.get("status_code") or resp.get("status")
        if status:
            logs.append({"time": time_str, "level": "INFO", "msg": f"HTTP 响应状态: {status}"})
        assert_errors = resp.get("assert_errors") or []
        if isinstance(assert_errors, list):
            for err in assert_errors:
                if err:
                    logs.append({"time": time_str, "level": "ERROR", "msg": str(err)})

    error = (row.error_message or "").strip()
    if error:
        for line in error.splitlines():
            text = line.strip()
            if not text:
                continue
            level = "ERROR"
            if any(k in text.lower() for k in ("warn", "warning", "警告")):
                level = "WARN"
            logs.append({"time": time_str, "level": level, "msg": text})

    if not any(log["level"] == "ERROR" for log in logs):
        if row.run_status in {"failed", "error"}:
            logs.append({
                "time": time_str,
                "level": "WARN",
                "msg": "执行失败，但未记录详细错误信息，请查看响应体",
            })

    return logs


def _case_update_schema_from_model(case: Any, **overrides: Any) -> ApiAutoTestCaseUpdateSchema:
    payload = ApiAutoTestCaseOutSchema.model_validate(case).model_dump()
    payload.update(overrides)
    return ApiAutoTestCaseUpdateSchema(**payload)


def _resolve_case_assertion_before(case_config: dict[str, Any] | None) -> str:
    cfg = case_config or {}
    if str(cfg.get("execMode") or "").lower() == "python":
        script = str(cfg.get("pythonScript") or cfg.get("python_script") or "").strip()
        if script:
            return script
    expected_body = str(cfg.get("expectedBody") or "").strip()
    if expected_body:
        return f"# 期望响应体\n{expected_body}"
    expected_sc = cfg.get("expectedStatusCode")
    if expected_sc is not None:
        return f"assert response.status_code == {expected_sc}"
    return "# 无现有断言配置"


def _build_repair_patch(
    *,
    error: str,
    resp: dict[str, Any],
    case_config: dict[str, Any] | None,
) -> dict[str, Any]:
    before = _resolve_case_assertion_before(case_config)
    actual_status = resp.get("status_code") or resp.get("status")
    options: list[dict[str, str]] = []
    error_lower = error.lower()

    if "状态码" in error or "status" in error_lower:
        if actual_status:
            options.append({
                "label": "推荐方案",
                "summary": "根据实际响应更新状态码断言",
                "after": f"assert response.status_code == {actual_status}",
            })

    if any(k in error for k in ("断言", "assert", "不包含", "不一致", "期望")):
        body = resp.get("body")
        if body is None:
            body = resp.get("response_body")
        if isinstance(body, (dict, list)):
            body_text = json.dumps(body, ensure_ascii=False, indent=2)
            options.append({
                "label": "推荐方案" if not options else "备选 1",
                "summary": "根据实际响应更新响应体断言",
                "after": f"# 期望响应体\n{body_text[:4000]}",
            })
        elif actual_status:
            options.append({
                "label": "备选 1" if options else "推荐方案",
                "summary": "退化为状态码断言",
                "after": f"assert response.status_code == {actual_status}",
            })

    if not options:
        hint = error[:800] if error else "请检查请求参数、鉴权与断言配置"
        options.append({
            "label": "推荐方案",
            "summary": "根据失败信息生成基础修复建议",
            "after": f"# 修复建议\n# {hint}\nassert response.status_code in (200, 201)",
        })

    primary = options[0]
    alternatives = [
        {"label": item.get("label") or f"备选 {idx}", "summary": item["summary"], "after": item["after"]}
        for idx, item in enumerate(options[1:], start=1)
    ]
    return {
        "before": before,
        "after": primary["after"],
        "summary": primary["summary"],
        "alternatives": alternatives,
    }


class ApiAutoAiWorkspaceService:
    """AI 工作台业务服务。"""

    @classmethod
    async def _ensure_project(cls, auth: AuthSchema, project_id: int) -> None:
        ctx = await ApiAutoAiOrchestrationService.get_project_context(auth, project_id)
        if not ctx:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def list_requests(
        cls,
        auth: AuthSchema,
        project_id: int,
        *,
        folder_id: int | None = None,
    ) -> list[dict[str, Any]]:
        await cls._ensure_project(auth, project_id)
        search: dict[str, tuple[str, Any]] = {"project_id": ("eq", project_id)}
        if folder_id is not None:
            search["folder_id"] = ("eq", folder_id)
        rows = await ApiAutoRequestCRUD(auth).get_obj_list_crud(
            search=search,
            order_by=[{"updated_time": "desc"}],
        )
        return [
            {
                "id": row.id,
                "folder_id": row.folder_id,
                "name": row.name,
                "method": row.method,
                "path": row.path or "",
                "description": row.description or "",
            }
            for row in rows
        ]

    @classmethod
    async def get_request_preview(cls, auth: AuthSchema, request_id: int) -> dict[str, Any]:
        row = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=request_id)
        if not row:
            raise CustomException(msg="接口不存在")
        params: list[dict[str, Any]] = []
        for group_name, items in (
            ("query", row.query_params or []),
            ("header", row.headers or []),
        ):
            if not isinstance(items, list):
                continue
            for item in items:
                if not isinstance(item, dict):
                    continue
                params.append({
                    "name": str(item.get("key") or item.get("name") or ""),
                    "type": str(item.get("type") or "string"),
                    "required": bool(item.get("required")),
                    "description": str(item.get("description") or ""),
                    "in": group_name,
                })
        body_preview = row.body_content or ""
        if row.body_type == "json" and body_preview:
            try:
                body_preview = json.dumps(json.loads(body_preview), ensure_ascii=False, indent=2)
            except json.JSONDecodeError:
                pass
        return {
            "id": row.id,
            "project_id": row.project_id,
            "method": row.method,
            "path": row.path,
            "title": row.name,
            "description": row.description or "",
            "parameters": params,
            "response_sample": body_preview or "{\n  \"code\": 0,\n  \"message\": \"success\"\n}",
            "asserts": row.asserts or [],
        }

    @classmethod
    def _generate_from_request_row(cls, row: Any, *, include_security: bool, include_perf: bool) -> list[dict[str, Any]]:
        method = str(row.method or "GET").upper()
        path = str(row.path or "/")
        headers = {}
        if isinstance(row.headers, list):
            for item in row.headers:
                if isinstance(item, dict) and item.get("key"):
                    headers[str(item["key"])] = str(item.get("value") or "")
        body = _parse_json_body(row.body_content)
        cases: list[dict[str, Any]] = [
            {
                "id": f"TC-{uuid.uuid4().hex[:6]}",
                "title": f"{method} {path} - 正常请求",
                "priority": "high",
                "category": "positive",
                "steps": [{
                    "type": "request",
                    "method": method,
                    "path": path,
                    "headers": headers or {"Content-Type": "application/json"},
                    "body": body or {},
                    "expected_status": "200",
                    "expected": "响应状态码 200",
                }],
                "expected_result": "接口返回成功",
            },
            {
                "id": f"TC-{uuid.uuid4().hex[:6]}",
                "title": f"{method} {path} - 无认证请求",
                "priority": "medium",
                "category": "negative",
                "steps": [{
                    "type": "request",
                    "method": method,
                    "path": path,
                    "headers": {},
                    "body": body or {},
                    "expected_status": "401",
                    "expected": "响应状态码 401",
                }],
                "expected_result": "未授权访问被拒绝",
            },
        ]
        if body:
            cases.append({
                "id": f"TC-{uuid.uuid4().hex[:6]}",
                "title": f"{method} {path} - 参数校验失败",
                "priority": "medium",
                "category": "boundary",
                "steps": [{
                    "type": "request",
                    "method": method,
                    "path": path,
                    "headers": headers or {"Content-Type": "application/json"},
                    "body": {},
                    "expected_status": "400",
                    "expected": "响应状态码 400",
                }],
                "expected_result": "参数校验失败",
            })
        if include_security:
            cases.append({
                "id": f"TC-{uuid.uuid4().hex[:6]}",
                "title": f"{method} {path} - SQL 注入探测",
                "priority": "low",
                "category": "security",
                "steps": [{
                    "type": "request",
                    "method": method,
                    "path": path,
                    "headers": headers or {"Content-Type": "application/json"},
                    "body": {"payload": "' OR '1'='1"},
                    "expected_status": "400|422",
                    "expected": "恶意输入被拒绝",
                }],
                "expected_result": "安全校验通过",
            })
        if include_perf:
            cases.append({
                "id": f"TC-{uuid.uuid4().hex[:6]}",
                "title": f"{method} {path} - 响应时间",
                "priority": "low",
                "category": "performance",
                "steps": [{
                    "type": "request",
                    "method": method,
                    "path": path,
                    "headers": headers or {"Content-Type": "application/json"},
                    "body": body or {},
                    "expected_status": "200",
                    "expected": "响应时间 < 1000ms",
                }],
                "expected_result": "性能满足要求",
            })
        return cases

    @classmethod
    async def generate_cases(cls, auth: AuthSchema, data: ApiAutoAiGenerateCasesSchema) -> dict[str, Any]:
        await cls._ensure_project(auth, data.project_id)
        started = time.perf_counter()
        request_id = data.request_id
        raw_cases: list[dict[str, Any]] = []
        preview: dict[str, Any] | None = None

        if data.gen_method == "info":
            if not request_id:
                raise CustomException(msg="请选择接口")
            row = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=request_id)
            if not row or int(row.project_id) != data.project_id:
                raise CustomException(msg="接口不存在")
            preview = await cls.get_request_preview(auth, request_id)
            path = str(row.path or "")
            method = str(row.method or "").upper()
            ctx = await ApiAutoAiOrchestrationService.get_project_context(auth, data.project_id)
            spec_path = (data.spec_path or ctx.get("openapi_spec") or "").strip()
            if spec_path:
                result = generate_api_test_cases(
                    spec_path=spec_path,
                    include_positive=True,
                    include_negative=True,
                    include_boundary=True,
                )
                if not result.get("error"):
                    filtered = [
                        c for c in (result.get("test_cases") or [])
                        if any(
                            isinstance(s, dict)
                            and str(s.get("path") or "") == path
                            and str(s.get("method") or "").upper() == method
                            for s in (c.get("steps") or [])
                        )
                    ]
                    raw_cases = filtered or cls._generate_from_request_row(
                        row,
                        include_security=data.include_security,
                        include_perf=data.include_perf,
                    )
                else:
                    raw_cases = cls._generate_from_request_row(
                        row,
                        include_security=data.include_security,
                        include_perf=data.include_perf,
                    )
            else:
                raw_cases = cls._generate_from_request_row(
                    row,
                    include_security=data.include_security,
                    include_perf=data.include_perf,
                )
        elif data.gen_method == "existing":
            if not request_id:
                raise CustomException(msg="请选择接口")
            existing = await ApiAutoTestCaseCRUD(auth).get_obj_list_crud(
                search={"project_id": ("eq", data.project_id), "request_id": ("eq", request_id)},
                order_by=[{"id": "desc"}],
            )
            existing = list(existing)[:20]
            if not existing:
                raise CustomException(msg="当前接口暂无已有用例，请先使用其他生成方式")
            preview = await cls.get_request_preview(auth, request_id)
            for item in existing:
                raw_cases.append({
                    "id": f"TC-{uuid.uuid4().hex[:6]}",
                    "title": f"{item.name} - 补充场景",
                    "priority": item.priority or "P2",
                    "category": "positive",
                    "steps": [{
                        "type": "request",
                        "method": item.method,
                        "path": item.api_path,
                        "headers": {"Content-Type": "application/json"},
                        "body": {},
                        "expected_status": "200",
                        "expected": "响应符合预期",
                    }],
                    "expected_result": f"基于用例 {item.name} 扩展",
                })
        else:
            ctx = await ApiAutoAiOrchestrationService.get_project_context(auth, data.project_id)
            spec_path = (data.spec_path or ctx.get("openapi_spec") or "").strip()
            if not spec_path:
                raise CustomException(msg="请先在项目设置中配置 Swagger / OpenAPI URL")
            result = generate_api_test_cases(
                spec_path=spec_path,
                include_positive=True,
                include_negative=True,
                include_boundary=True,
            )
            if result.get("error"):
                raise CustomException(msg=str(result["error"]))
            raw_cases = result.get("test_cases") or []
            if request_id:
                row = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=request_id)
                if row:
                    preview = await cls.get_request_preview(auth, request_id)
                    path = str(row.path or "")
                    method = str(row.method or "").upper()
                    raw_cases = [
                        c for c in raw_cases
                        if any(
                            isinstance(s, dict)
                            and str(s.get("path") or "") == path
                            and str(s.get("method") or "").upper() == method
                            for s in (c.get("steps") or [])
                        )
                    ]
            if not preview and request_id:
                preview = await cls.get_request_preview(auth, request_id)
            if not preview:
                parsed = parse_openapi_spec(spec_path)
                if not parsed.get("error") and parsed.get("endpoints"):
                    ep = parsed["endpoints"][0]
                    preview = {
                        "method": ep.get("method"),
                        "path": ep.get("path"),
                        "title": ep.get("summary") or ep.get("path"),
                        "description": ep.get("description") or "",
                        "parameters": ep.get("parameters") or [],
                        "response_sample": "{\n  \"code\": 0\n}",
                    }

        if not data.include_security:
            raw_cases = [c for c in raw_cases if str(c.get("category")) != "security"]
        if not data.include_perf:
            raw_cases = [c for c in raw_cases if str(c.get("category")) != "performance"]
        max_count = max(1, min(data.case_count or 50, 200))
        raw_cases = raw_cases[:max_count]

        cases = [
            _normalize_engine_case(item, request_id=request_id)
            for item in raw_cases
        ]
        duration_ms = int((time.perf_counter() - started) * 1000)
        engine_payload = {
            "spec_title": (preview or {}).get("title") if isinstance(preview, dict) else "AI 生成用例",
            "spec_version": "1.0",
            "test_cases": raw_cases,
            "total_cases": len(raw_cases),
            "request_id": request_id,
        }
        from .draft_service import ApiAutoAiWorkspaceDraftService

        draft_id = await ApiAutoAiWorkspaceDraftService.save_cases_draft(
            auth,
            project_id=data.project_id,
            engine_result=engine_payload,
            source="panel",
            title=f"面板生成 · {len(cases)} 条用例",
            request_id=request_id,
        )
        return {
            "cases": cases,
            "total": len(cases),
            "duration_ms": duration_ms,
            "preview": preview,
            "draft_id": draft_id,
        }

    @classmethod
    async def import_draft_cases(cls, auth: AuthSchema, draft_id: int) -> dict[str, Any]:
        from .draft_service import ApiAutoAiWorkspaceDraftService

        return await ApiAutoAiWorkspaceDraftService.get_draft_cases(
            auth,
            draft_id,
            normalize_fn=_normalize_engine_case,
        )

    @classmethod
    def _walk_json_paths(
        cls,
        value: Any,
        prefix: str = "$",
        *,
        strategy: str,
        assert_types: list[str],
    ) -> list[dict[str, Any]]:
        rows: list[dict[str, Any]] = []
        if isinstance(value, dict):
            for key, child in value.items():
                path = f"{prefix}.{key}" if prefix != "$" else f"$.{key}"
                if isinstance(child, (dict, list)):
                    if strategy == "full" or key in {"code", "message", "data", "success"}:
                        rows.extend(cls._walk_json_paths(child, path, strategy=strategy, assert_types=assert_types))
                else:
                    rows.append({
                        "id": f"a-{uuid.uuid4().hex[:6]}",
                        "expression": path,
                        "assertType": "等于" if isinstance(child, (int, float, bool)) else "存在",
                        "expected": str(child),
                        "description": f"字段 {key} 校验",
                        "level": "required" if key in {"code", "token", "id"} else "recommended",
                    })
        elif isinstance(value, list) and value:
            rows.extend(cls._walk_json_paths(value[0], f"{prefix}[0]", strategy=strategy, assert_types=assert_types))
        if "status" in assert_types and prefix == "$":
            rows.insert(0, {
                "id": f"a-{uuid.uuid4().hex[:6]}",
                "expression": "$.status",
                "assertType": "状态码",
                "expected": "200",
                "description": "HTTP 状态码为 200",
                "level": "required",
            })
        return rows[:40]

    @classmethod
    async def generate_assertions(cls, auth: AuthSchema, data: ApiAutoAiGenerateAssertionsSchema) -> dict[str, Any]:
        if data.request_id:
            row = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=data.request_id)
            if not row or int(row.project_id) != data.project_id:
                raise CustomException(msg="接口不存在")
        try:
            payload = json.loads(data.response_json)
        except json.JSONDecodeError as exc:
            raise CustomException(msg=f"响应 JSON 格式无效: {exc}") from exc
        assertions = cls._walk_json_paths(
            payload,
            strategy=data.strategy,
            assert_types=data.assert_types,
        )
        if data.biz_rules.strip():
            assertions.append({
                "id": f"a-{uuid.uuid4().hex[:6]}",
                "expression": "$",
                "assertType": "业务规则",
                "expected": data.biz_rules.strip()[:200],
                "description": "业务规则补充",
                "level": "optional",
            })
        return {"assertions": assertions, "total": len(assertions)}

    @classmethod
    def _map_ai_assertion_to_rule(cls, item: dict[str, Any]) -> dict[str, Any]:
        assert_type = str(item.get("assertType") or "")
        expression = str(item.get("expression") or "").strip()
        expected = item.get("expected")
        description = str(item.get("description") or item.get("name") or "").strip()

        if assert_type == "状态码" or expression in {"$.status", "$.statusCode"}:
            try:
                value: Any = int(expected)  # type: ignore[arg-type]
            except (TypeError, ValueError):
                value = expected
            return {
                "kind": "structured",
                "source": "status_code",
                "op": "equals",
                "value": value,
                "message": description or "HTTP 状态码断言",
            }

        if assert_type == "业务规则":
            return {
                "kind": "structured",
                "source": "response_body",
                "op": "contains",
                "value": str(expected or ""),
                "message": description or "业务规则断言",
            }

        path = expression if expression.startswith("$") else f"$.{expression.lstrip('.')}"
        return {
            "kind": "structured",
            "source": "response_json",
            "op": "equals",
            "path": path,
            "value": expected,
            "message": description or path,
        }

    @classmethod
    def _merge_assert_rules(
        cls,
        existing: list[dict[str, Any]] | None,
        incoming: list[dict[str, Any]],
        *,
        replace: bool,
    ) -> list[dict[str, Any]]:
        if replace:
            return incoming
        merged = list(existing or [])
        seen = {
            (
                str(r.get("source") or ""),
                str(r.get("path") or ""),
                str(r.get("op") or r.get("operator") or ""),
                str(r.get("value") or r.get("expected") or ""),
            )
            for r in merged
            if isinstance(r, dict)
        }
        for rule in incoming:
            key = (
                str(rule.get("source") or ""),
                str(rule.get("path") or ""),
                str(rule.get("op") or rule.get("operator") or ""),
                str(rule.get("value") or rule.get("expected") or ""),
            )
            if key in seen:
                continue
            seen.add(key)
            merged.append(rule)
        return merged

    @classmethod
    def _sync_case_config_from_rules(cls, cfg: dict[str, Any], rules: list[dict[str, Any]]) -> dict[str, Any]:
        next_cfg = dict(cfg or {})
        for rule in rules:
            source = str(rule.get("source") or "")
            if source == "status_code":
                try:
                    next_cfg["expectedStatusCode"] = int(rule.get("value"))
                except (TypeError, ValueError):
                    pass
            elif source == "response_json" and rule.get("path"):
                path = str(rule.get("path") or "")
                expected = rule.get("value")
                next_cfg.setdefault("ai_assertions", [])
                ai_rows = list(next_cfg.get("ai_assertions") or [])
                ai_rows.append({"path": path, "expected": expected, "message": rule.get("message") or ""})
                next_cfg["ai_assertions"] = ai_rows
                if expected is not None and path not in ("$", ""):
                    next_cfg["assertType"] = "json"
                    next_cfg["expectedBody"] = json.dumps({path: expected}, ensure_ascii=False)
        return next_cfg

    @classmethod
    async def apply_assertions(cls, auth: AuthSchema, data: ApiAutoAiApplyAssertionsSchema) -> dict[str, Any]:
        await cls._ensure_project(auth, data.project_id)
        if not data.assertions:
            raise CustomException(msg="请选择要应用的断言")

        request_row = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=data.request_id)
        if not request_row or int(request_row.project_id) != data.project_id:
            raise CustomException(msg="接口不存在")

        incoming = [cls._map_ai_assertion_to_rule(a.model_dump()) for a in data.assertions]
        merged_asserts = cls._merge_assert_rules(
            request_row.asserts if isinstance(request_row.asserts, list) else [],
            incoming,
            replace=data.replace,
        )

        request_payload = ApiAutoRequestOutSchema.model_validate(request_row).model_dump()
        request_payload["asserts"] = merged_asserts
        await ApiAutoRequestCRUD(auth).update_obj_crud(
            id=data.request_id,
            data=ApiAutoRequestUpdateSchema(**request_payload),
        )

        updated_case_ids: list[int] = []
        if data.sync_linked_cases:
            from app.ntesterc_common.ntesterc_enums import QueueEnum

            case_search = {
                "project_id": (QueueEnum.eq.value, data.project_id),
                "request_id": (QueueEnum.eq.value, data.request_id),
            }
            linked_cases = await ApiAutoTestCaseCRUD(auth).get_obj_list_crud(search=case_search)
            for case in linked_cases:
                cfg = cls._sync_case_config_from_rules(
                    case.case_config if isinstance(case.case_config, dict) else {},
                    incoming,
                )
                case_payload = ApiAutoTestCaseOutSchema.model_validate(case).model_dump()
                case_payload["case_config"] = cfg
                await ApiAutoTestCaseCRUD(auth).update_obj_crud(
                    id=case.id,
                    data=ApiAutoTestCaseUpdateSchema(**case_payload),
                )
                updated_case_ids.append(int(case.id))

        return {
            "request_id": data.request_id,
            "assert_count": len(merged_asserts),
            "applied_count": len(incoming),
            "updated_case_ids": updated_case_ids,
        }

    @classmethod
    async def list_failed_cases(
        cls,
        auth: AuthSchema,
        project_id: int,
        *,
        keyword: str = "",
        limit: int = 50,
    ) -> list[dict[str, Any]]:
        await cls._ensure_project(auth, project_id)
        search = ApiAutoRunLogQueryParam.build_search(project_id=project_id, run_status="failed")
        rows = await ApiAutoRunLogCRUD(auth).get_obj_list_crud(
            search=search,
            order_by=[{"id": "desc"}],
        )
        rows = list(rows)[:limit]
        items: list[dict[str, Any]] = []
        for row in rows:
            snap = row.request_snapshot if isinstance(row.request_snapshot, dict) else {}
            method = str(snap.get("method") or "GET").upper()
            path = str(snap.get("path") or snap.get("url") or "/")
            name = str(row.target_name or snap.get("name") or f"执行记录 #{row.id}")
            if keyword:
                hay = f"{name} {path} {row.error_message or ''}".lower()
                if keyword.lower() not in hay:
                    continue
            items.append({
                "id": str(row.id),
                "run_log_id": row.id,
                "name": name,
                "method": method,
                "path": path,
                "status": "failed",
                "failedAt": str(row.created_time) if row.created_time else "",
                "errorMessage": row.error_message or "",
            })
        return items

    @classmethod
    async def get_failure_detail(cls, auth: AuthSchema, run_log_id: int) -> dict[str, Any]:
        row = await ApiAutoRunLogCRUD(auth).get_obj_by_id_crud(id=run_log_id)
        if not row:
            raise CustomException(msg="执行记录不存在")
        req = row.request_snapshot if isinstance(row.request_snapshot, dict) else {}
        resp = row.response_snapshot if isinstance(row.response_snapshot, dict) else {}
        error = row.error_message or ""
        causes = []
        if "401" in error or "403" in error:
            causes.append({"label": "认证/权限失效", "percent": 85})
        if "500" in error or "pool" in error.lower():
            causes.append({"label": "服务端或依赖异常", "percent": 90})
        if "断言" in error or "assert" in error.lower():
            causes.append({"label": "断言或字段变更", "percent": 80})
        if not causes:
            causes = [{"label": "待进一步分析", "percent": 60}]
        return {
            "run_log_id": row.id,
            "name": row.target_name or f"执行记录 #{row.id}",
            "method": str(req.get("method") or "GET"),
            "path": str(req.get("path") or req.get("url") or "/"),
            "http_status": resp.get("status_code") or resp.get("status") or "",
            "error_message": error,
            "response_body": json.dumps(resp.get("body") or resp, ensure_ascii=False, indent=2),
            "response_headers": json.dumps(resp.get("headers") or {}, ensure_ascii=False, indent=2),
            "root_cause": error or "执行失败，请查看响应与日志",
            "causes": causes,
            "logs": _extract_execution_logs(row),
            "run_type": row.run_type,
            "target_id": row.target_id,
        }

    @classmethod
    async def generate_repair_patch(
        cls,
        auth: AuthSchema,
        data: ApiAutoAiGenerateRepairPatchSchema,
    ) -> dict[str, Any]:
        row = await ApiAutoRunLogCRUD(auth).get_obj_by_id_crud(id=data.run_log_id)
        if not row:
            raise CustomException(msg="执行记录不存在")
        case_config: dict[str, Any] | None = None
        if row.run_type == "test_case" and row.target_id:
            case = await ApiAutoTestCaseCRUD(auth).get_obj_by_id_crud(id=int(row.target_id))
            if case and isinstance(case.case_config, dict):
                case_config = case.case_config
        resp = row.response_snapshot if isinstance(row.response_snapshot, dict) else {}
        patch = _build_repair_patch(
            error=row.error_message or "",
            resp=resp,
            case_config=case_config,
        )
        return {
            "run_log_id": row.id,
            "target_id": row.target_id,
            "run_type": row.run_type,
            **patch,
        }

    @classmethod
    async def apply_repair_patch(
        cls,
        auth: AuthSchema,
        data: ApiAutoAiApplyRepairPatchSchema,
    ) -> dict[str, Any]:
        row = await ApiAutoRunLogCRUD(auth).get_obj_by_id_crud(id=data.run_log_id)
        if not row:
            raise CustomException(msg="执行记录不存在")
        if row.run_type != "test_case" or not row.target_id:
            raise CustomException(msg="当前执行记录未关联可修复的测试用例，仅支持 test_case 类型")
        case = await ApiAutoTestCaseCRUD(auth).get_obj_by_id_crud(id=int(row.target_id))
        if not case:
            raise CustomException(msg="关联用例不存在")

        patch = data.patch_after.strip()
        if not patch:
            raise CustomException(msg="修复内容不能为空")

        cfg = dict(case.case_config or {})
        if str(cfg.get("execMode") or "").lower() == "python":
            cfg["pythonScript"] = patch
        elif patch.startswith("# 期望响应体"):
            cfg["expectedBody"] = patch.split("\n", 1)[-1].strip()
            cfg["assertType"] = "json"
        elif "status_code" in patch:
            match = re.search(r"==\s*(\d+)", patch)
            if match:
                cfg["expectedStatusCode"] = int(match.group(1))
            else:
                cfg["expectedBody"] = patch
        else:
            cfg["expectedBody"] = patch

        remark = case.remark or ""
        if data.commit_msg:
            remark = f"{remark} · {data.commit_msg}".strip(" ·")

        await ApiAutoTestCaseCRUD(auth).update_obj_crud(
            id=int(row.target_id),
            data=_case_update_schema_from_model(case, case_config=cfg, remark=remark or case.remark),
        )
        return {
            "case_id": int(row.target_id),
            "apply_scope": data.apply_scope,
            "message": "修复已应用到用例",
        }

    @classmethod
    def _build_case_config(cls, case: dict[str, Any]) -> dict[str, Any]:
        headers = case.get("headers") if isinstance(case.get("headers"), dict) else {}
        body = case.get("body") if isinstance(case.get("body"), dict) else {}
        header_rows = [
            {"id": f"h-{i}", "key": k, "value": str(v), "type": "string", "required": False, "description": ""}
            for i, (k, v) in enumerate(headers.items())
        ]
        return {
            "bodyType": "raw",
            "rawContentType": "application/json",
            "rawBody": json.dumps(body, ensure_ascii=False, indent=2),
            "headerRows": header_rows or [{"id": "h-0", "key": "", "value": "", "type": "string", "required": False, "description": ""}],
            "expectedStatusCode": int(case.get("expectedStatus") or 200),
            "expectedBody": case.get("assertion") or "",
            "assertType": "json",
            "execResult": "pending",
            "execMode": "http",
            "ai_generated": True,
            "ai_source": case.get("source"),
        }

    @classmethod
    async def adopt_cases(cls, auth: AuthSchema, data: ApiAutoAiAdoptCasesSchema) -> dict[str, Any]:
        await cls._ensure_project(auth, data.project_id)
        if not data.cases:
            raise CustomException(msg="请选择要采纳的用例")
        if data.target_type == "test_case":
            if data.folder_id is not None:
                folder = await ApiAutoFolderCRUD(auth).get_obj_by_id_crud(id=data.folder_id)
                if not folder or int(folder.project_id) != data.project_id:
                    raise CustomException(msg="目录不存在")
        elif data.target_type == "collection":
            if not data.collection_id:
                raise CustomException(msg="请选择集合")
            collection = await ApiAutoCollectionCRUD(auth).get_obj_by_id_crud(id=data.collection_id)
            if not collection or int(collection.project_id) != data.project_id:
                raise CustomException(msg="集合不存在")
        else:
            raise CustomException(msg="不支持的采纳目标")

        created_ids: list[int] = []
        for item in data.cases:
            case_dict = item.model_dump()
            payload = ApiAutoTestCaseCreateSchema(
                project_id=data.project_id,
                folder_id=data.folder_id if data.target_type == "test_case" else None,
                request_id=case_dict.get("request_id"),
                name=str(case_dict.get("name") or "AI 生成用例"),
                code=f"AI-{uuid.uuid4().hex[:10]}",
                api_path=str(case_dict.get("path") or "/"),
                method=str(case_dict.get("method") or "GET"),
                priority=str(case_dict.get("priority") or "P2"),
                case_status="active" if data.mark_active else "draft",
                remark=str(case_dict.get("assertion") or ""),
                case_config=cls._build_case_config(case_dict),
            )
            row = await ApiAutoTestCaseCRUD(auth).create_obj_crud(data=payload)
            if row:
                created_ids.append(int(row.id))

        if data.target_type == "collection" and data.collection_id:
            collection = await ApiAutoCollectionCRUD(auth).get_obj_by_id_crud(id=data.collection_id)
            if collection:
                links = list(collection.case_links or [])
                for cid in created_ids:
                    if cid not in links:
                        links.append(cid)
                await ApiAutoCollectionCRUD(auth).update_obj_crud(
                    id=data.collection_id,
                    data=ApiAutoCollectionUpdateSchema(
                        project_id=data.project_id,
                        name=collection.name,
                        code=collection.code,
                        description=collection.description,
                        collection_status=collection.collection_status,
                        steps=collection.steps,
                        case_links=links,
                        mock_config=collection.mock_config,
                    ),
                )

        if data.draft_id:
            from .draft_service import ApiAutoAiWorkspaceDraftService

            await ApiAutoAiWorkspaceDraftService.mark_adopted(auth, data.draft_id)

        return {"created_ids": created_ids, "count": len(created_ids)}
