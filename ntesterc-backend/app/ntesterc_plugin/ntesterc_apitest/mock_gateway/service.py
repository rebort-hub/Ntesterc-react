# @author: ntesterc

from __future__ import annotations

import asyncio
import json
import uuid
from typing import Any

from fastapi import Request
from fastapi.responses import JSONResponse, Response
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..collection.crud import ApiAutoCollectionCRUD
from ..collection.schema import ApiAutoCollectionUpdateSchema
from ..project.crud import ApiAutoProjectCRUD
from .crud import ApiAutoMockRuleCRUD
from .matcher import pick_mock_rule
from .mock_script import execute_mock_python_script
from .model import ApiAutoMockRuleModel
from .schema import (
    ApiAutoMockConfigSchema,
    ApiAutoMockPreviewSchema,
    ApiAutoMockRuleOutSchema,
    ApiAutoMockRuleQueryParam,
    ApiAutoMockSyncSchema,
)


class ApiAutoMockGatewayService:
    """Mock 网关服务层"""

    @staticmethod
    def _rule_out(obj: Any) -> dict:
        data = ApiAutoMockRuleOutSchema.model_validate(obj).model_dump()
        data["path"] = data.get("path_pattern") or "/"
        return data

    @classmethod
    async def _ensure_collection(cls, auth: AuthSchema, collection_id: int) -> Any:
        col = await ApiAutoCollectionCRUD(auth).get_obj_by_id_crud(id=collection_id)
        if not col:
            raise CustomException(msg="集合不存在")
        return col

    @classmethod
    async def get_rules_service(
        cls, auth: AuthSchema, search: ApiAutoMockRuleQueryParam | None = None
    ) -> list[dict]:
        rows = await ApiAutoMockRuleCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"sort_order": "asc"}, {"id": "asc"}],
        )
        return [cls._rule_out(row) for row in rows]

    @classmethod
    async def sync_rules_service(cls, auth: AuthSchema, project_id: int, data: ApiAutoMockSyncSchema) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        col = await cls._ensure_collection(auth, data.collection_id)
        if col.project_id != project_id:
            raise CustomException(msg="集合不属于当前项目")
        crud = ApiAutoMockRuleCRUD(auth)
        await crud.delete_by_collection_crud(data.collection_id)
        created = 0
        for index, item in enumerate(data.rules):
            rule_key = (item.rule_key or f"rule-{item.request_id or index}").strip()
            if not rule_key:
                rule_key = f"rule-{uuid.uuid4().hex[:8]}"
            row = ApiAutoMockRuleModel(
                project_id=project_id,
                collection_id=data.collection_id,
                request_id=item.request_id,
                rule_key=rule_key,
                name=item.name or rule_key,
                method=item.method,
                path_pattern=item.path_pattern or "/",
                enabled=item.enabled,
                status_code=item.status_code,
                delay_ms=item.delay_ms,
                response_headers=item.response_headers,
                response_body=item.response_body,
                response_mode=item.response_mode or "static",
                response_script=item.response_script,
                sort_order=item.sort_order if item.sort_order else index,
            )
            auth.db.add(row)
            created += 1
        mock_cfg = data.mock_config.model_dump()
        update = ApiAutoCollectionUpdateSchema(
            project_id=col.project_id,
            name=col.name,
            code=col.code,
            steps=col.steps,
            mock_config=mock_cfg,
            collection_status=col.collection_status,
            status=col.status,
            description=col.description,
        )
        await ApiAutoCollectionCRUD(auth).update_obj_crud(id=col.id, data=update)
        await auth.db.flush()
        return {"collection_id": data.collection_id, "rule_count": created, "mock_config": mock_cfg}

    @classmethod
    async def preview_service(
        cls, auth: AuthSchema, project_id: int, collection_id: int, request: Request
    ) -> dict:
        col = await cls._ensure_collection(auth, collection_id)
        if col.project_id != project_id:
            raise CustomException(msg="集合不属于当前项目")
        cfg = ApiAutoMockConfigSchema.model_validate(col.mock_config or {})
        base = str(request.base_url).rstrip("/")
        tag = cfg.tag or "default"
        example = f"{base}/apitest/mock_gateway/serve/{project_id}/{tag}/users/1"
        return ApiAutoMockPreviewSchema(
            project_id=project_id,
            collection_id=collection_id,
            tag=tag,
            base_url=f"{base}/apitest/mock_gateway/serve/{project_id}/{tag}",
            example_path=example,
        ).model_dump()

    @classmethod
    async def _load_active_rules(
        cls, db: AsyncSession, project_id: int, tag: str
    ) -> tuple[list[dict[str, Any]], ApiAutoMockConfigSchema | None]:
        from ..collection.model import ApiAutoCollectionModel

        sql = select(ApiAutoCollectionModel).where(
            ApiAutoCollectionModel.project_id == project_id,
            ApiAutoCollectionModel.is_deleted == False,  # noqa: E712
        )
        result = await db.execute(sql)
        collections = result.scalars().all()
        target_col = None
        for col in collections:
            cfg = col.mock_config if isinstance(col.mock_config, dict) else {}
            if not cfg.get("enabled"):
                continue
            col_tag = str(cfg.get("tag") or "default")
            if col_tag == tag:
                target_col = col
                break
        if not target_col:
            return [], None
        cfg = ApiAutoMockConfigSchema.model_validate(target_col.mock_config or {})
        sql_rules = select(ApiAutoMockRuleModel).where(
            ApiAutoMockRuleModel.collection_id == target_col.id,
            ApiAutoMockRuleModel.project_id == project_id,
            ApiAutoMockRuleModel.is_deleted == False,  # noqa: E712
        )
        rule_result = await db.execute(sql_rules)
        rules = [
            {
                "method": row.method,
                "path_pattern": row.path_pattern,
                "enabled": row.enabled,
                "status_code": row.status_code,
                "delay_ms": row.delay_ms,
                "response_headers": row.response_headers,
                "response_body": row.response_body,
                "response_mode": getattr(row, "response_mode", None) or "static",
                "response_script": getattr(row, "response_script", None),
                "sort_order": row.sort_order,
            }
            for row in rule_result.scalars().all()
        ]
        return rules, cfg

    @classmethod
    async def serve_mock_request(
        cls,
        db: AsyncSession,
        *,
        project_id: int,
        tag: str,
        path: str,
        method: str,
        request: Request,
    ) -> Response:
        rules, cfg = await cls._load_active_rules(db, project_id, tag)
        if not cfg or not cfg.enabled:
            return JSONResponse(status_code=404, content={"code": 404, "message": "Mock 未启用或标签不存在"})
        rel_path = "/" + path.lstrip("/")
        if cfg.base_path:
            base = cfg.base_path.rstrip("/")
            if not rel_path.startswith(base):
                return JSONResponse(status_code=404, content={"code": 404, "message": "路径不在 Mock 基础路径下"})
            rel_path = rel_path[len(base) :] or "/"
        rule = pick_mock_rule(rules, method=method, path=rel_path)
        if not rule:
            return JSONResponse(
                status_code=404,
                content={"code": 404, "message": f"未匹配 Mock 规则: {method} {rel_path}"},
            )
        delay_ms = int(rule.get("delay_ms") or 0)
        if delay_ms > 0:
            await asyncio.sleep(delay_ms / 1000)
        req_body = ""
        try:
            req_body = (await request.body()).decode("utf-8", errors="replace")
        except Exception:
            req_body = ""
        query_map = {str(k): str(v) for k, v in request.query_params.items()}
        mode = str(rule.get("response_mode") or "static").lower()
        if mode == "python" and rule.get("response_script"):
            try:
                dyn = execute_mock_python_script(
                    str(rule.get("response_script") or ""),
                    method=method,
                    path=rel_path,
                    headers={k: v for k, v in request.headers.items()},
                    query=query_map,
                    body_text=req_body,
                )
                status_code = int(dyn.get("status_code") or 200)
                headers = dyn.get("response_headers") if isinstance(dyn.get("response_headers"), dict) else {}
                body_text = str(dyn.get("response_body") or "")
            except Exception as exc:
                return JSONResponse(
                    status_code=500,
                    content={"code": 500, "message": f"Mock Python 脚本执行失败: {exc}"},
                )
        else:
            status_code = int(rule.get("status_code") or 200)
            headers = rule.get("response_headers") if isinstance(rule.get("response_headers"), dict) else {}
            body_text = rule.get("response_body") or ""
        content_type = headers.get("Content-Type") or headers.get("content-type") or "application/json; charset=utf-8"
        if "content-type" not in {k.lower() for k in headers}:
            headers = {**headers, "Content-Type": content_type}
        if content_type.startswith("application/json"):
            try:
                payload = json.loads(body_text) if body_text.strip() else {}
                return JSONResponse(status_code=status_code, content=payload, headers=headers)
            except json.JSONDecodeError:
                pass
        return Response(content=body_text, status_code=status_code, headers=headers, media_type=content_type.split(";")[0])
