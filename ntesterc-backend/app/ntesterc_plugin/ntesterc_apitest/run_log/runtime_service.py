# @author: ntesterc
"""接口自动化运行时服务。"""

from __future__ import annotations

import uuid
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..auth_profile.crud import ApiAutoAuthProfileCRUD
from ..collection.crud import ApiAutoCollectionCRUD
from ..environment.crud import ApiAutoEnvironmentCRUD
from ..project.global_config_model import ApiAutoGlobalConfigModel
from ..request.crud import ApiAutoRequestCRUD
from ..request.version_model import ApiAutoRequestVersionModel
from ..test_case.crud import ApiAutoTestCaseCRUD
from ..test_case.schema import ApiAutoTestCaseUpdateSchema
from .crud import ApiAutoRunLogCRUD
from ..engine.collection_runner import run_collection_pipeline
from ..engine.context import ExecutionContext
from ..engine.request_runner import run_request_pipeline
from ..protocol.runners import execute_protocol_request
from .http_executor import execute_http_request, normalize_variables
from .schema import ApiAutoRunLogCreateSchema


class ApiAutoRuntimeService:
    """执行请求/集合并写入运行日志。"""

    @classmethod
    async def _load_global_config(cls, auth: AuthSchema, project_id: int) -> ApiAutoGlobalConfigModel | None:
        from sqlalchemy import select

        sql = select(ApiAutoGlobalConfigModel).where(
            ApiAutoGlobalConfigModel.project_id == project_id,
            ApiAutoGlobalConfigModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        return result.scalar_one_or_none()

    @classmethod
    async def _build_execution_context(
        cls,
        auth: AuthSchema,
        project_id: int,
        environment_id: int | None,
        extra_vars: dict | None,
    ) -> tuple[ExecutionContext, Any | None]:
        env_row = None
        env_vars: Any = None
        if environment_id is not None:
            env_row = await ApiAutoEnvironmentCRUD(auth).get_obj_by_id_crud(id=environment_id)
            if not env_row or env_row.project_id != project_id:
                raise CustomException(msg="环境不存在或不属于当前项目")
            env_vars = env_row.variables
        global_cfg = await cls._load_global_config(auth, project_id)
        ctx = ExecutionContext.create(
            global_vars=global_cfg.variables if global_cfg else None,
            env_vars=env_vars,
            runtime_overrides=extra_vars,
            combo_texts=global_cfg.texts if global_cfg else None,
        )
        return ctx, env_row

    @classmethod
    async def _load_variables(
        cls, auth: AuthSchema, project_id: int, environment_id: int | None, extra_vars: dict | None
    ) -> tuple[dict[str, str], dict[str, Any] | None]:
        ctx, env_row = await cls._build_execution_context(auth, project_id, environment_id, extra_vars)
        return dict(ctx.variables), env_row

    @classmethod
    async def _execute_request_with_context(
        cls,
        auth: AuthSchema,
        request_obj: Any,
        ctx: ExecutionContext,
        env_row: Any | None,
        *,
        auth_profile_id: int | None = None,
        runtime_overrides: dict | None = None,
    ) -> dict[str, Any]:
        extra_config = getattr(request_obj, "extra_config", None)
        extra_dict = extra_config if isinstance(extra_config, dict) else None
        auth_type, auth_config = await cls._resolve_request_auth(
            auth,
            request_obj.project_id,
            auth_profile_id,
            extra_dict,
        )
        return await run_request_pipeline(
            request_obj=request_obj,
            ctx=ctx,
            env_row=env_row,
            auth_type=auth_type,
            auth_config=auth_config,
            runtime_overrides=runtime_overrides,
        )

    @classmethod
    def _request_snapshot(cls, request_obj: Any) -> dict:
        return {
            "id": request_obj.id,
            "name": request_obj.name,
            "code": request_obj.code,
            "protocol": getattr(request_obj, "protocol", "http"),
            "method": request_obj.method,
            "path": request_obj.path,
            "headers": request_obj.headers,
            "query_params": request_obj.query_params,
            "body_type": request_obj.body_type,
            "body_content": request_obj.body_content,
            "extra_config": getattr(request_obj, "extra_config", None),
            "base_url_override": request_obj.base_url_override,
        }

    @classmethod
    async def _create_run_log(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        environment_id: int | None,
        run_type: str,
        target_id: int | None,
        target_name: str | None,
        request_snapshot: dict | list | None,
        response_snapshot: dict | list | None,
        run_status: str,
        duration_ms: int | None,
        error_message: str | None = None,
    ) -> dict:
        data = ApiAutoRunLogCreateSchema(
            project_id=project_id,
            environment_id=environment_id,
            run_type=run_type,
            target_id=target_id,
            target_name=target_name,
            run_status=run_status,
            duration_ms=duration_ms,
            request_snapshot=request_snapshot,
            response_snapshot=response_snapshot,
            error_message=error_message,
        )
        obj = await ApiAutoRunLogCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="写入执行记录失败")
        from .service import ApiAutoRunLogService

        return ApiAutoRunLogService._out(obj)

    @classmethod
    def _cookie_rows_from_extra(cls, extra: dict[str, Any] | None) -> list[dict[str, str]]:
        if not isinstance(extra, dict):
            return []
        rows = extra.get("cookies")
        if not isinstance(rows, list):
            return []
        out: list[dict[str, str]] = []
        for row in rows:
            if not isinstance(row, dict):
                continue
            if row.get("enabled") is False:
                continue
            key = str(row.get("key") or "").strip()
            if key:
                out.append({"key": key, "value": str(row.get("value") or "")})
        return out

    @classmethod
    def _merge_request_headers(cls, headers: list | None, extra: dict[str, Any] | None) -> list:
        rows = list(headers or [])
        cookie_rows = cls._cookie_rows_from_extra(extra if isinstance(extra, dict) else None)
        if not cookie_rows:
            return rows
        cookie_val = "; ".join(f"{r['key']}={r['value']}" for r in cookie_rows)
        filtered = [
            r
            for r in rows
            if not (isinstance(r, dict) and str(r.get("key") or "").lower() == "cookie")
        ]
        return [*filtered, {"key": "Cookie", "value": cookie_val}]

    @classmethod
    def _auth_from_extra(cls, extra: dict[str, Any] | None) -> tuple[str | None, dict[str, Any] | None]:
        if not isinstance(extra, dict):
            return None, None
        auth_type = str(extra.get("authType") or "none").lower()
        if auth_type == "bearer":
            return "bearer", {"token": extra.get("authBearer") or ""}
        if auth_type == "basic":
            return "basic", {
                "username": extra.get("authBasicUser") or "",
                "password": extra.get("authBasicPass") or "",
            }
        return None, None

    @classmethod
    async def _resolve_request_auth(
        cls,
        auth: AuthSchema,
        project_id: int,
        auth_profile_id: int | None,
        extra: dict[str, Any] | None,
    ) -> tuple[str | None, dict[str, Any] | None]:
        effective_profile_id = auth_profile_id
        if effective_profile_id is None and isinstance(extra, dict):
            pid = extra.get("auth_profile_id")
            if pid is not None:
                try:
                    effective_profile_id = int(pid)
                except (TypeError, ValueError):
                    effective_profile_id = None
        if effective_profile_id is not None:
            profile = await ApiAutoAuthProfileCRUD(auth).get_obj_by_id_crud(id=effective_profile_id)
            if not profile or profile.project_id != project_id:
                raise CustomException(msg="鉴权配置不存在")
            return profile.auth_type, profile.config
        return cls._auth_from_extra(extra if isinstance(extra, dict) else None)

    @classmethod
    async def run_request(
        cls,
        auth: AuthSchema,
        request_id: int,
        *,
        environment_id: int | None = None,
        extra_vars: dict | None = None,
        save_snapshot: bool = False,
        snapshot_tag: str | None = None,
        auth_profile_id: int | None = None,
    ) -> dict:
        request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=request_id)
        if not request_obj:
            raise CustomException(msg="接口不存在")
        ctx, env_row = await cls._build_execution_context(
            auth, request_obj.project_id, environment_id, extra_vars
        )
        result = await cls._execute_request_with_context(
            auth,
            request_obj,
            ctx,
            env_row,
            auth_profile_id=auth_profile_id,
        )
        run_status = "passed" if result.get("passed") else "failed"
        if result.get("error"):
            run_status = "error"
        log_row = await cls._create_run_log(
            auth,
            project_id=request_obj.project_id,
            environment_id=environment_id,
            run_type="request",
            target_id=request_obj.id,
            target_name=request_obj.name,
            request_snapshot=cls._request_snapshot(request_obj),
            response_snapshot=result,
            run_status=run_status,
            duration_ms=result.get("duration_ms"),
            error_message=result.get("error"),
        )
        if save_snapshot:
            from ..request.schema import ApiAutoRequestOutSchema

            snapshot = ApiAutoRequestOutSchema.model_validate(request_obj).model_dump()
            version = ApiAutoRequestVersionModel(
                request_id=request_obj.id,
                version_tag=snapshot_tag or f"run-{uuid.uuid4().hex[:8]}",
                snapshot=snapshot,
            )
            auth.db.add(version)
            await auth.db.flush()
        return {**result, "run_log_id": log_row.get("id"), "run_log": log_row}

    @classmethod
    async def run_collection(
        cls,
        auth: AuthSchema,
        collection_id: int,
        *,
        environment_id: int | None = None,
        extra_vars: dict | None = None,
    ) -> dict:
        collection = await ApiAutoCollectionCRUD(auth).get_obj_by_id_crud(id=collection_id)
        if not collection:
            raise CustomException(msg="场景集合不存在")
        steps = collection.steps if isinstance(collection.steps, list) else []
        ctx, env_row = await cls._build_execution_context(
            auth, collection.project_id, environment_id, extra_vars
        )

        async def _run_step(_index: int, step: dict[str, Any], step_ctx: ExecutionContext) -> dict[str, Any]:
            request_id = step.get("request_id")
            if not request_id:
                return {"passed": False, "error": "步骤缺少 request_id", "assert_errors": ["步骤缺少 request_id"]}
            request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=int(request_id))
            if not request_obj:
                raise CustomException(msg="接口不存在")
            overrides = step.get("runtime_overrides") if isinstance(step.get("runtime_overrides"), dict) else None
            return await cls._execute_request_with_context(
                auth,
                request_obj,
                step_ctx,
                env_row,
                runtime_overrides=overrides,
            )

        pipeline_summary = await run_collection_pipeline(
            steps=steps,
            ctx=ctx,
            run_step=_run_step,
            default_fail_fast=True,
        )
        summary = {
            "collection_id": collection.id,
            "collection_name": collection.name,
            **pipeline_summary,
        }
        run_status = "failed" if not pipeline_summary.get("passed") else "passed"
        log_row = await cls._create_run_log(
            auth,
            project_id=collection.project_id,
            environment_id=environment_id,
            run_type="collection",
            target_id=collection.id,
            target_name=collection.name,
            request_snapshot={"steps": steps},
            response_snapshot=summary,
            run_status=run_status,
            duration_ms=pipeline_summary.get("duration_ms"),
        )
        return {**summary, "run_log_id": log_row.get("id"), "run_log": log_row}

    @classmethod
    def _cfg_rows(cls, cfg: dict[str, Any], key: str) -> list[dict[str, str]]:
        rows = cfg.get(key)
        if not isinstance(rows, list):
            return []
        out: list[dict[str, str]] = []
        for row in rows:
            if isinstance(row, dict) and str(row.get("key") or "").strip():
                out.append({"key": str(row["key"]), "value": str(row.get("value") or "")})
        return out

    @classmethod
    def _auth_from_cfg(cls, cfg: dict[str, Any]) -> tuple[str | None, dict[str, Any] | None]:
        auth_type = str(cfg.get("authType") or "none").lower()
        if auth_type == "bearer":
            return "bearer", {"token": cfg.get("authBearer") or ""}
        if auth_type == "basic":
            return "basic", {
                "username": cfg.get("authBasicUser") or "",
                "password": cfg.get("authBasicPass") or "",
            }
        return None, None

    @classmethod
    def _body_from_cfg(cls, cfg: dict[str, Any], step: dict[str, Any] | None = None) -> tuple[str, str | None]:
        step = step or {}
        body_type = str(step.get("body_type") or cfg.get("bodyType") or "none").lower()
        if body_type == "none":
            return "none", None
        if body_type in {"raw", "json"} or cfg.get("bodyType") == "raw":
            raw_ct = str(cfg.get("rawContentType") or "application/json")
            bt = "json" if "json" in raw_ct else "raw"
            content = step.get("body_content") or step.get("body_text") or cfg.get("rawBody") or ""
            return bt, str(content)
        rows = step.get("body_params") if isinstance(step.get("body_params"), list) else cfg.get("bodyParams")
        mapping = normalize_variables(rows)
        from urllib.parse import urlencode

        return "urlencoded", urlencode(mapping)

    @classmethod
    def _apply_case_asserts(cls, cfg: dict[str, Any], result: dict[str, Any]) -> dict[str, Any]:
        errors = list(result.get("assert_errors") or [])
        expected_sc = cfg.get("expectedStatusCode")
        if expected_sc is not None and result.get("status_code") != expected_sc:
            errors.append(f"期望状态码 {expected_sc}，实际 {result.get('status_code')}")
        expected_headers = cls._cfg_rows(cfg, "expectedHeaderRows")
        resp_headers = result.get("response_headers") or {}
        if isinstance(resp_headers, dict):
            lowered = {str(k).lower(): str(v) for k, v in resp_headers.items()}
            for row in expected_headers:
                key = row["key"].lower()
                exp = row["value"]
                act = lowered.get(key)
                if act != exp:
                    errors.append(f"期望响应头 {row['key']}={exp}，实际 {act}")
        expected_body = str(cfg.get("expectedBody") or "").strip()
        if expected_body:
            assert_type = str(cfg.get("assertType") or "json")
            resp_text = result.get("response_text") or ""
            if assert_type == "contains" and expected_body not in resp_text:
                errors.append("响应体不包含期望内容")
            elif assert_type == "equals" and expected_body != resp_text.strip():
                errors.append("响应体与期望内容不一致")
        result = {**result, "assert_errors": errors, "passed": len(errors) == 0}
        return result

    @classmethod
    async def _run_case_http_step(
        cls,
        auth: AuthSchema,
        *,
        case: Any,
        cfg: dict[str, Any],
        step: dict[str, Any] | None,
        env_row: Any | None,
        variables: dict[str, str],
        request_id: int | None = None,
    ) -> dict[str, Any]:
        step = step or {}
        request_obj = None
        if request_id or step.get("request_id"):
            rid = int(request_id or step.get("request_id"))
            request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=rid)
            if not request_obj:
                raise CustomException(msg="关联接口不存在")

        method = str(step.get("method") or (request_obj.method if request_obj else case.method) or "GET").upper()
        path = str(
            step.get("path")
            or step.get("api_path")
            or (request_obj.path if request_obj else case.api_path)
            or "/"
        )
        headers = step.get("headers") if isinstance(step.get("headers"), list) else None
        if headers is None:
            headers = cls._cfg_rows(cfg, "headerRows")
            cookie_rows = cls._cfg_rows(cfg, "cookieRows")
            if cookie_rows:
                cookie_val = "; ".join(f"{r['key']}={r['value']}" for r in cookie_rows)
                headers = [*headers, {"key": "Cookie", "value": cookie_val}]
        if request_obj and request_obj.headers and not step.get("headers"):
            base_headers = normalize_variables(request_obj.headers)
            merged = {h["key"]: h["value"] for h in headers}
            merged.update({str(k): str(v) for k, v in base_headers.items()})
            headers = [{"key": k, "value": v} for k, v in merged.items()]

        query_params = step.get("query_params") if isinstance(step.get("query_params"), list) else cls._cfg_rows(cfg, "queryParams")
        body_type, body_content = cls._body_from_cfg(cfg, step)
        if request_obj and body_type == "none" and request_obj.body_type not in {None, "", "none"}:
            body_type = request_obj.body_type
            body_content = request_obj.body_content

        auth_type, auth_config = cls._auth_from_cfg(cfg)
        timeout_ms = int(step.get("timeout_ms") or cfg.get("timeoutMs") or 5000)
        timeout_sec = max(1, int(timeout_ms / 1000))

        if request_obj and getattr(request_obj, "protocol", "http") not in {"http", "https", ""}:
            result = await execute_protocol_request(
                protocol=getattr(request_obj, "protocol", None) or "http",
                method=method,
                base_url=env_row.base_url if env_row else "",
                path=path,
                headers=headers,
                query_params=query_params,
                body_type=body_type,
                body_content=body_content,
                timeout_sec=timeout_sec,
                verify_ssl=env_row.verify_ssl if env_row else True,
                follow_redirects=request_obj.follow_redirects,
                variables=variables,
                auth_type=auth_type,
                auth_config=auth_config,
                base_url_override=request_obj.base_url_override,
                extra_config=getattr(request_obj, "extra_config", None),
            )
        else:
            result = await execute_http_request(
                method=method,
                base_url=env_row.base_url if env_row else "",
                path=path,
                headers=headers,
                query_params=query_params,
                body_type=body_type,
                body_content=body_content,
                timeout_sec=timeout_sec,
                verify_ssl=env_row.verify_ssl if env_row else True,
                follow_redirects=True,
                variables=variables,
                auth_type=auth_type,
                auth_config=auth_config,
                base_url_override=request_obj.base_url_override if request_obj else None,
            )
        return cls._apply_case_asserts(cfg, result)

    @classmethod
    async def _sync_case_exec_result(cls, auth: AuthSchema, case: Any, passed: bool) -> None:
        """执行完成后回写用例 case_config.execResult，供列表展示执行状态。"""
        cfg = dict(case.case_config) if isinstance(case.case_config, dict) else {}
        cfg["execResult"] = "passed" if passed else "failed"
        await ApiAutoTestCaseCRUD(auth).update_obj_crud(
            id=case.id,
            data=ApiAutoTestCaseUpdateSchema(
                project_id=case.project_id,
                folder_id=case.folder_id,
                request_id=case.request_id,
                name=case.name,
                code=case.code,
                api_path=case.api_path or "/",
                method=case.method or "GET",
                priority=case.priority or "P2",
                case_status=case.case_status or "draft",
                owner=case.owner,
                tags=case.tags,
                remark=case.remark,
                case_config=cfg,
                status=case.status or "0",
                description=case.description,
            ),
        )

    @classmethod
    async def run_test_case(
        cls,
        auth: AuthSchema,
        case_id: int,
        *,
        environment_id: int | None = None,
        extra_vars: dict | None = None,
    ) -> dict:
        case = await ApiAutoTestCaseCRUD(auth).get_obj_by_id_crud(id=case_id)
        if not case:
            raise CustomException(msg="接口用例不存在")
        cfg = case.case_config if isinstance(case.case_config, dict) else {}
        exec_mode = str(cfg.get("execMode") or cfg.get("exec_mode") or "http").lower()
        variables, env_row = await cls._load_variables(auth, case.project_id, environment_id, extra_vars)

        if exec_mode == "python":
            from .case_script import execute_python_case_script

            script = str(cfg.get("pythonScript") or cfg.get("python_script") or "")
            py_result = await execute_python_case_script(
                script,
                {"case": {"id": case.id, "name": case.name}, "variables": variables},
            )
            summary = {
                "case_id": case.id,
                "case_name": case.name,
                "exec_mode": "python",
                "passed": py_result.get("passed"),
                "message": py_result.get("message"),
                "logs": py_result.get("logs"),
                "duration_ms": 0,
                "step_count": 1,
                "steps": [{"step_index": 0, "step_name": "python", "result": py_result}],
            }
            run_status = "passed" if py_result.get("passed") else "failed"
            log_row = await cls._create_run_log(
                auth,
                project_id=case.project_id,
                environment_id=environment_id,
                run_type="test_case",
                target_id=case.id,
                target_name=case.name,
                request_snapshot={"case_config": cfg, "exec_mode": "python"},
                response_snapshot=summary,
                run_status=run_status,
                duration_ms=0,
            )
            await cls._sync_case_exec_result(auth, case, bool(py_result.get("passed")))
            exec_result = "passed" if py_result.get("passed") else "failed"
            return {**summary, "run_log_id": log_row.get("id"), "run_log": log_row, "execResult": exec_result}

        if exec_mode == "keyword":
            from .case_script import execute_keyword_case_script

            script = str(cfg.get("keywordScript") or cfg.get("keyword_script") or "")

            async def _http_runner() -> dict[str, Any]:
                return await cls._run_case_http_step(
                    auth,
                    case=case,
                    cfg=cfg,
                    step=None,
                    env_row=env_row,
                    variables=variables,
                    request_id=case.request_id,
                )

            kw_result = await execute_keyword_case_script(
                script,
                {"variables": variables},
                http_runner=_http_runner,
                auth=auth,
                project_id=case.project_id,
            )
            summary = {
                "case_id": case.id,
                "case_name": case.name,
                "exec_mode": "keyword",
                "passed": kw_result.get("passed"),
                "message": kw_result.get("message"),
                "logs": kw_result.get("logs"),
                "duration_ms": int((kw_result.get("last_http") or {}).get("duration_ms") or 0),
                "step_count": 1,
                "steps": [{"step_index": 0, "step_name": "keyword", "result": kw_result}],
            }
            run_status = "passed" if kw_result.get("passed") else "failed"
            log_row = await cls._create_run_log(
                auth,
                project_id=case.project_id,
                environment_id=environment_id,
                run_type="test_case",
                target_id=case.id,
                target_name=case.name,
                request_snapshot={"case_config": cfg, "exec_mode": "keyword"},
                response_snapshot=summary,
                run_status=run_status,
                duration_ms=summary["duration_ms"],
            )
            await cls._sync_case_exec_result(auth, case, bool(kw_result.get("passed")))
            exec_result = "passed" if kw_result.get("passed") else "failed"
            return {**summary, "run_log_id": log_row.get("id"), "run_log": log_row, "execResult": exec_result}

        steps = cfg.get("steps") if isinstance(cfg.get("steps"), list) else []
        step_results: list[dict[str, Any]] = []
        total_duration = 0
        failed = False

        async def _run_one(index: int, step: dict[str, Any] | None, rid: int | None = None) -> dict[str, Any]:
            sleep_ms = int((step or {}).get("sleep_ms") or 0)
            if sleep_ms > 0:
                import asyncio

                await asyncio.sleep(sleep_ms / 1000)
            return await cls._run_case_http_step(
                auth,
                case=case,
                cfg=cfg,
                step=step,
                env_row=env_row,
                variables=variables,
                request_id=rid,
            )

        if steps:
            for index, step in enumerate(steps):
                if not isinstance(step, dict):
                    continue
                rid = int(step["request_id"]) if step.get("request_id") else None
                one = await _run_one(index, step, rid)
                step_results.append({"step_index": index, "step_name": step.get("name"), "result": one})
                total_duration += int(one.get("duration_ms") or 0)
                if not one.get("passed"):
                    failed = True
                    break
        else:
            one = await _run_one(0, None, case.request_id)
            step_results.append({"step_index": 0, "step_name": case.name, "result": one})
            total_duration += int(one.get("duration_ms") or 0)
            failed = not one.get("passed")

        summary = {
            "case_id": case.id,
            "case_name": case.name,
            "step_count": len(step_results),
            "passed": not failed,
            "duration_ms": total_duration,
            "steps": step_results,
        }
        run_status = "failed" if failed else "passed"
        log_row = await cls._create_run_log(
            auth,
            project_id=case.project_id,
            environment_id=environment_id,
            run_type="test_case",
            target_id=case.id,
            target_name=case.name,
            request_snapshot={"case_config": cfg, "api_path": case.api_path, "method": case.method},
            response_snapshot=summary,
            run_status=run_status,
            duration_ms=total_duration,
        )
        await cls._sync_case_exec_result(auth, case, not failed)
        exec_result = "passed" if not failed else "failed"
        return {**summary, "run_log_id": log_row.get("id"), "run_log": log_row, "execResult": exec_result}
