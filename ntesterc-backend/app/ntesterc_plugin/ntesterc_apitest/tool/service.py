# @author: ntesterc

from __future__ import annotations

import json
import re
import uuid
from typing import Any
from urllib.parse import urlparse

import httpx

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..folder.crud import ApiAutoFolderCRUD
from ..folder.schema import ApiAutoFolderCreateSchema
from ..project.crud import ApiAutoProjectCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..request.schema import ApiAutoRequestCreateSchema
from ..protocol.runners import execute_protocol_request
from ..run_log.http_executor import execute_http_request
from .schema import (
    ApiAutoToolHttpPreviewSchema,
    ApiAutoToolImportCurlSchema,
    ApiAutoToolImportDubboLogSchema,
    ApiAutoToolImportGenericSchema,
    ApiAutoToolImportHarSchema,
    ApiAutoToolImportHttpLogSchema,
    ApiAutoToolImportOpenApiSchema,
    ApiAutoToolImportPostmanSchema,
    ApiAutoToolImportSwaggerUrlSchema,
    ApiAutoToolJsonPathSchema,
    ApiAutoToolProtocolPreviewSchema,
)
from .openapi_parser import (
    parse_openapi_document,
    parse_openapi_paths,
    parse_postman_items,
)
from .parsers import (
    parse_curl_command,
    parse_dubbo_log_payload,
    parse_har_document,
    parse_http_log_payload,
)


class ApiAutoToolService:
    """调试工具服务层"""

    _BUILTINS: list[dict[str, str]] = [
        {"name": "uuid", "description": "生成 UUID", "example": "{{$uuid}}"},
        {"name": "timestamp", "description": "当前 Unix 时间戳（秒）", "example": "{{$timestamp}}"},
        {"name": "timestamp_ms", "description": "当前 Unix 时间戳（毫秒）", "example": "{{$timestamp_ms}}"},
        {"name": "datetime", "description": "当前日期时间字符串", "example": "{{$datetime}}"},
        {"name": "random_int", "description": "随机整数，参数：min max", "example": "{{$random_int 1 100}}"},
        {"name": "random_string", "description": "随机字母数字串，参数：长度", "example": "{{$random_string 8}}"},
        {"name": "md5", "description": "MD5 摘要，参数：原文", "example": "{{$md5 hello}}"},
        {"name": "sha256", "description": "SHA256 摘要，参数：原文", "example": "{{$sha256 hello}}"},
        {"name": "base64_encode", "description": "Base64 编码", "example": "{{$base64_encode hello}}"},
        {"name": "base64_decode", "description": "Base64 解码", "example": "{{$base64_decode aGVsbG8=}}"},
        {"name": "upper", "description": "转大写", "example": "{{$upper abc}}"},
        {"name": "lower", "description": "转小写", "example": "{{$lower ABC}}"},
        {"name": "length", "description": "字符串长度", "example": "{{$length hello}}"},
        {"name": "substr", "description": "子串，参数：start length", "example": "{{$substr hello 0 2}}"},
        {"name": "replace", "description": "替换，参数：old new", "example": "{{$replace hello l L}}"},
    ]

    @classmethod
    async def ping_service(cls) -> dict:
        return {"ok": True, "service": "ntesterc_apitest"}

    @classmethod
    async def get_builtins_service(cls) -> list[dict[str, str]]:
        return list(cls._BUILTINS)

    @classmethod
    def _resolve_json_path(cls, payload: Any, json_path: str) -> Any:
        path = (json_path or "").strip()
        if not path or path == "$":
            return payload
        if path.startswith("$."):
            path = path[2:]
        elif path.startswith("$"):
            path = path[1:].lstrip(".")
        current = payload
        for segment in path.split("."):
            if not segment:
                continue
            match = re.match(r"^([^\[]+)(\[(\d+)\])?$", segment)
            if not match:
                raise ValueError(f"无效路径段: {segment}")
            key = match.group(1)
            index = match.group(3)
            if isinstance(current, dict):
                current = current.get(key)
            else:
                raise ValueError(f"无法访问键 {key}")
            if index is not None:
                if not isinstance(current, list):
                    raise ValueError(f"{key} 不是数组")
                current = current[int(index)]
        return current

    @classmethod
    async def json_path_service(cls, data: ApiAutoToolJsonPathSchema) -> dict:
        try:
            value = cls._resolve_json_path(data.payload, data.json_path)
            return {"ok": True, "value": value}
        except Exception as exc:
            return {"ok": False, "error": str(exc)}

    @classmethod
    async def http_preview_service(cls, data: ApiAutoToolHttpPreviewSchema) -> dict:
        parsed = urlparse(data.url)
        base_url = f"{parsed.scheme}://{parsed.netloc}" if parsed.scheme and parsed.netloc else ""
        path = parsed.path or "/"
        if parsed.query:
            path = f"{path}?{parsed.query}"
        headers = data.headers or []
        if isinstance(headers, list):
            header_rows = [{"key": h.get("key", ""), "value": h.get("value", "")} for h in headers]
        else:
            header_rows = headers
        query_rows = data.query or []
        return await execute_http_request(
            method=data.method,
            base_url=base_url,
            path=path,
            headers=header_rows,
            query_params=query_rows,
            body_type=data.body_type,
            body_content=data.body_text,
            timeout_sec=data.timeout_sec,
            verify_ssl=data.verify_ssl,
            auth_type=data.auth_type,
            auth_config=data.auth_config,
        )

    @classmethod
    async def protocol_preview_service(cls, data: ApiAutoToolProtocolPreviewSchema) -> dict:
        proto = (data.protocol or "http").lower()
        if proto in ("http", "https"):
            if not data.url.strip():
                raise CustomException(msg="HTTP 预览需要 url")
            return await cls.http_preview_service(
                ApiAutoToolHttpPreviewSchema(
                    method=data.method,
                    url=data.url,
                    headers=data.headers,
                    query=data.query,
                    body_text=data.body_text,
                    body_type=data.body_type,
                    verify_ssl=data.verify_ssl,
                    timeout_sec=data.timeout_sec,
                )
            )
        parsed = urlparse(data.url) if data.url else None
        base_url = ""
        path = data.url or ""
        if parsed and parsed.scheme and parsed.netloc:
            base_url = f"{parsed.scheme}://{parsed.netloc}"
            path = parsed.path or "/"
            if parsed.query:
                path = f"{path}?{parsed.query}"
        return await execute_protocol_request(
            protocol=proto,
            method=data.method,
            base_url=base_url,
            path=path,
            headers=data.headers,
            query_params=data.query,
            body_type=data.body_type,
            body_content=data.body_text,
            timeout_sec=data.timeout_sec,
            verify_ssl=data.verify_ssl,
            follow_redirects=True,
            variables=None,
            auth_type=None,
            auth_config=None,
            base_url_override=data.url if proto == "dubbo" else None,
            extra_config=data.extra_config,
        )

    @classmethod
    async def _ensure_project(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def _ensure_folder(cls, auth: AuthSchema, project_id: int, folder_id: int | None) -> None:
        if folder_id is None:
            return
        folder = await ApiAutoFolderCRUD(auth).get_obj_by_id_crud(id=folder_id)
        if not folder or folder.project_id != project_id:
            raise CustomException(msg="目录不存在")

    @classmethod
    async def _create_request_from_draft(
        cls,
        auth: AuthSchema,
        project_id: int,
        folder_id: int | None,
        *,
        name: str,
        method: str,
        path: str,
        protocol: str = "http",
        headers: list | None = None,
        query_params: list | None = None,
        body_type: str = "none",
        body_content: str | None = None,
        description: str | None = None,
        extra_config: dict | None = None,
    ) -> None:
        code = f"IMP-{uuid.uuid4().hex[:8]}"
        payload = ApiAutoRequestCreateSchema(
            project_id=project_id,
            folder_id=folder_id,
            name=name[:256],
            code=code,
            protocol=protocol,
            method=method.upper(),
            path=path[:512] or "/",
            headers=headers,
            query_params=query_params,
            body_type=body_type,
            body_content=body_content,
            description=description,
            extra_config=extra_config,
        )
        await ApiAutoRequestCRUD(auth).create_obj_crud(data=payload)

    @classmethod
    async def _get_or_create_folder_path(
        cls,
        auth: AuthSchema,
        project_id: int,
        base_folder_id: int | None,
        segments: list[str],
        cache: dict[tuple[int | None, str], int],
    ) -> int | None:
        parent_id = base_folder_id
        crud = ApiAutoFolderCRUD(auth)
        for seg in segments:
            name = seg.strip()
            if not name:
                continue
            key = (parent_id, name)
            if key in cache:
                parent_id = cache[key]
                continue
            existing = await crud.get(project_id=project_id, parent_id=parent_id, name=name)
            if existing:
                folder_id = int(existing.id)
            else:
                created = await crud.create_obj_crud(
                    data=ApiAutoFolderCreateSchema(
                        project_id=project_id,
                        parent_id=parent_id,
                        name=name[:128],
                    )
                )
                if not created:
                    raise CustomException(msg=f"创建目录「{name}」失败")
                folder_id = int(created.id)
            cache[key] = folder_id
            parent_id = folder_id
        return parent_id

    @classmethod
    async def _import_structured_drafts(
        cls,
        auth: AuthSchema,
        project_id: int,
        base_folder_id: int | None,
        drafts: list[dict[str, Any]],
        *,
        organize_folders: bool = True,
    ) -> dict:
        folder_cache: dict[tuple[int | None, str], int] = {}
        created = 0
        for draft in drafts:
            target_folder_id = base_folder_id
            if organize_folders:
                segments = draft.get("folder_path")
                if isinstance(segments, list) and segments:
                    target_folder_id = await cls._get_or_create_folder_path(
                        auth,
                        project_id,
                        base_folder_id,
                        [str(s) for s in segments],
                        folder_cache,
                    )
            await cls._create_request_from_draft(
                auth,
                project_id,
                target_folder_id,
                name=str(draft.get("name") or "imported"),
                method=str(draft.get("method") or "GET"),
                path=str(draft.get("path") or "/"),
                protocol=str(draft.get("protocol") or "http"),
                headers=draft.get("headers"),
                query_params=draft.get("query_params"),
                body_type=str(draft.get("body_type") or "none"),
                body_content=draft.get("body_content"),
                description=draft.get("description"),
                extra_config=draft.get("extra_config"),
            )
            created += 1
        return {
            "created_requests": created,
            "created_folders": len(folder_cache),
            "folder_id": base_folder_id,
        }

    @classmethod
    async def _import_drafts(
        cls,
        auth: AuthSchema,
        project_id: int,
        folder_id: int | None,
        drafts: list[dict[str, Any]],
    ) -> dict:
        created = 0
        for draft in drafts:
            await cls._create_request_from_draft(
                auth,
                project_id,
                folder_id,
                name=str(draft.get("name") or "imported"),
                method=str(draft.get("method") or "GET"),
                path=str(draft.get("path") or "/"),
                protocol=str(draft.get("protocol") or "http"),
                headers=draft.get("headers"),
                body_type=str(draft.get("body_type") or "none"),
                body_content=draft.get("body_content"),
                extra_config=draft.get("extra_config"),
            )
            created += 1
        return {"created_requests": created, "folder_id": folder_id}

    @classmethod
    def _resolve_openapi_spec(cls, spec: dict[str, Any] | None, spec_text: str | None) -> dict[str, Any]:
        if isinstance(spec, dict) and spec.get("paths"):
            return spec
        if spec_text and spec_text.strip():
            try:
                return parse_openapi_document(spec_text)
            except Exception as exc:
                raise CustomException(msg=f"OpenAPI 文档解析失败: {exc}") from exc
        raise CustomException(msg="OpenAPI 文档无效")

    @classmethod
    def _parse_openapi_paths(cls, spec: dict[str, Any]) -> list[dict[str, Any]]:
        return parse_openapi_paths(spec)

    @classmethod
    def _parse_postman_items(cls, items: list[Any], prefix: str = "") -> list[dict[str, str]]:
        # 兼容旧调用；新逻辑使用 openapi_parser.parse_postman_items
        del prefix
        return parse_postman_items(items)  # type: ignore[return-value]

    @classmethod
    async def import_openapi_service(cls, auth: AuthSchema, data: ApiAutoToolImportOpenApiSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        await cls._ensure_folder(auth, data.project_id, data.folder_id)
        spec = cls._resolve_openapi_spec(data.spec, data.spec_text)
        drafts = cls._parse_openapi_paths(spec)
        if not drafts:
            raise CustomException(msg="未解析到任何接口，请检查 OpenAPI paths")
        result = await cls._import_structured_drafts(
            auth,
            data.project_id,
            data.folder_id,
            drafts,
            organize_folders=data.organize_by_tags,
        )
        return result

    @classmethod
    async def import_postman_service(cls, auth: AuthSchema, data: ApiAutoToolImportPostmanSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        await cls._ensure_folder(auth, data.project_id, data.folder_id)
        items = data.collection.get("item") if isinstance(data.collection.get("item"), list) else []
        drafts = parse_postman_items(items)
        if not drafts:
            raise CustomException(msg="Postman 集合中未找到接口")
        return await cls._import_structured_drafts(
            auth,
            data.project_id,
            data.folder_id,
            drafts,
            organize_folders=data.organize_by_folders,
        )

    @classmethod
    async def _fetch_openapi_from_url(cls, url: str, bearer_token: str | None = None) -> dict[str, Any]:
        headers: dict[str, str] = {}
        if bearer_token and bearer_token.strip():
            token = bearer_token.strip()
            headers["Authorization"] = token if token.lower().startswith("bearer ") else f"Bearer {token}"
        async with httpx.AsyncClient(timeout=30, follow_redirects=True) as client:
            response = await client.get(url, headers=headers)
            response.raise_for_status()
            content_type = response.headers.get("content-type", "").lower()
            text = response.text
        if "application/json" in content_type or text.lstrip().startswith("{"):
            try:
                parsed = json.loads(text)
                if isinstance(parsed, dict):
                    return parsed
            except json.JSONDecodeError:
                pass
        return parse_openapi_document(text)

    @classmethod
    async def import_swagger_url_service(cls, auth: AuthSchema, data: ApiAutoToolImportSwaggerUrlSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        try:
            spec = await cls._fetch_openapi_from_url(data.url, data.bearer_token)
        except CustomException:
            raise
        except Exception as exc:
            raise CustomException(msg=f"拉取 Swagger 文档失败: {exc}") from exc
        if not isinstance(spec, dict):
            raise CustomException(msg="Swagger 文档格式无效")
        return await cls.import_openapi_service(
            auth,
            ApiAutoToolImportOpenApiSchema(
                project_id=data.project_id,
                spec=spec,
                folder_id=data.folder_id,
                environment_name=data.environment_name,
                organize_by_tags=data.organize_by_tags,
            ),
        )

    @classmethod
    async def import_generic_service(cls, auth: AuthSchema, data: ApiAutoToolImportGenericSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        await cls._ensure_folder(auth, data.project_id, data.folder_id)
        payload = data.payload or {}
        candidates: list[dict[str, Any]] = []
        if isinstance(payload, dict) and isinstance(payload.get("paths"), dict):
            candidates = cls._parse_openapi_paths(payload)
        elif isinstance(payload.get("item"), list):
            candidates = parse_postman_items(payload["item"])
        elif isinstance(payload.get("requests"), list):
            for row in payload["requests"]:
                if isinstance(row, dict):
                    candidates.append(
                        {
                            "name": str(row.get("name") or "imported"),
                            "method": str(row.get("method") or "GET").upper(),
                            "path": str(row.get("path") or row.get("url_path") or "/"),
                        }
                    )
        if not candidates:
            raise CustomException(msg="未能识别导入格式，请使用 OpenAPI / Postman JSON")
        result = await cls._import_structured_drafts(
            auth,
            data.project_id,
            data.folder_id,
            candidates,
            organize_folders=data.organize_by_tags,
        )
        result["source"] = data.source
        return result

    @classmethod
    async def import_curl_service(cls, auth: AuthSchema, data: ApiAutoToolImportCurlSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        await cls._ensure_folder(auth, data.project_id, data.folder_id)
        try:
            draft = parse_curl_command(data.curl_text)
        except ValueError as exc:
            raise CustomException(msg=str(exc)) from exc
        return await cls._import_drafts(auth, data.project_id, data.folder_id, [draft])

    @classmethod
    async def import_har_service(cls, auth: AuthSchema, data: ApiAutoToolImportHarSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        await cls._ensure_folder(auth, data.project_id, data.folder_id)
        try:
            drafts = parse_har_document(data.har)
        except ValueError as exc:
            raise CustomException(msg=str(exc)) from exc
        return await cls._import_drafts(auth, data.project_id, data.folder_id, drafts)

    @classmethod
    async def import_http_log_service(cls, auth: AuthSchema, data: ApiAutoToolImportHttpLogSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        await cls._ensure_folder(auth, data.project_id, data.folder_id)
        try:
            drafts = parse_http_log_payload(data.payload)
        except ValueError as exc:
            raise CustomException(msg=str(exc)) from exc
        return await cls._import_drafts(auth, data.project_id, data.folder_id, drafts)

    @classmethod
    async def import_dubbo_log_service(cls, auth: AuthSchema, data: ApiAutoToolImportDubboLogSchema) -> dict:
        await cls._ensure_project(auth, data.project_id)
        await cls._ensure_folder(auth, data.project_id, data.folder_id)
        try:
            drafts = parse_dubbo_log_payload(data.payload)
        except ValueError as exc:
            raise CustomException(msg=str(exc)) from exc
        return await cls._import_drafts(auth, data.project_id, data.folder_id, drafts)
