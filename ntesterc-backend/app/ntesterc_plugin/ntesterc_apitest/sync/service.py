# @author: ntesterc

from __future__ import annotations

import time
from datetime import datetime
from typing import Any

import httpx

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..collection.crud import ApiAutoCollectionCRUD
from ..project.crud import ApiAutoProjectCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..request.schema import ApiAutoRequestOutSchema
from ..tool.schema import ApiAutoToolImportSwaggerUrlSchema
from ..tool.service import ApiAutoToolService
from .crud import ApiAutoSyncRecordCRUD, ApiAutoSyncTargetCRUD
from .schema import (
    ApiAutoSyncOpenApiImportSchema,
    ApiAutoSyncPushSchema,
    ApiAutoSyncRecordCreateSchema,
    ApiAutoSyncTargetCreateSchema,
    ApiAutoSyncTargetOutSchema,
    ApiAutoSyncTargetQueryParam,
    ApiAutoSyncTargetUpdateSchema,
)


class ApiAutoSyncService:
    """数据同步服务层"""

    @staticmethod
    def _out_target(obj: Any) -> dict:
        return ApiAutoSyncTargetOutSchema.model_validate(obj).model_dump()

    @staticmethod
    def _serialize_request(obj: Any) -> dict:
        return ApiAutoRequestOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project_exists(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def get_target_list_service(
        cls, auth: AuthSchema, search: ApiAutoSyncTargetQueryParam | None = None
    ) -> list[dict]:
        rows = await ApiAutoSyncTargetCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"id": "desc"}],
        )
        return [cls._out_target(row) for row in rows]

    @classmethod
    async def create_target_service(cls, auth: AuthSchema, data: ApiAutoSyncTargetCreateSchema) -> dict:
        await cls._ensure_project_exists(auth, data.project_id)
        obj = await ApiAutoSyncTargetCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建同步目标失败")
        return {"id": obj.id}

    @classmethod
    async def update_target_service(
        cls, auth: AuthSchema, target_id: int, data: ApiAutoSyncTargetUpdateSchema
    ) -> dict:
        exist = await ApiAutoSyncTargetCRUD(auth).get_obj_by_id_crud(id=target_id)
        if not exist:
            raise CustomException(msg="同步目标不存在")
        await cls._ensure_project_exists(auth, exist.project_id)
        obj = await ApiAutoSyncTargetCRUD(auth).update_obj_crud(id=target_id, data=data)
        if not obj:
            raise CustomException(msg="更新同步目标失败")
        return {"id": obj.id}

    @classmethod
    async def delete_target_service(cls, auth: AuthSchema, target_id: int) -> None:
        exist = await ApiAutoSyncTargetCRUD(auth).get_obj_by_id_crud(id=target_id)
        if not exist:
            raise CustomException(msg="同步目标不存在")
        await cls._ensure_project_exists(auth, exist.project_id)
        await ApiAutoSyncTargetCRUD(auth).delete_obj_crud(ids=[target_id])

    @classmethod
    async def push_service(cls, auth: AuthSchema, project_id: int, data: ApiAutoSyncPushSchema) -> dict:
        await cls._ensure_project_exists(auth, project_id)
        target = await ApiAutoSyncTargetCRUD(auth).get_obj_by_id_crud(id=data.sync_target_id)
        if not target or target.project_id != project_id:
            raise CustomException(msg="同步目标不存在")
        url = (target.base_url or "").strip()
        if not url:
            raise CustomException(msg="同步推送地址为空")

        req_search: dict[str, tuple[str, Any]] = {"project_id": ("eq", project_id)}
        req_rows = await ApiAutoRequestCRUD(auth).get_obj_list_crud(search=req_search)
        mode = (data.sync_mode or "collection").lower()
        if mode == "single":
            if not data.request_ids or len(data.request_ids) != 1:
                raise CustomException(msg="单接口同步须指定唯一 request_ids")
            allowed = {data.request_ids[0]}
            req_rows = [row for row in req_rows if row.id in allowed]
        elif mode == "tag":
            tag = (data.tag_filter or "").strip().lower()
            if not tag:
                raise CustomException(msg="标签同步须指定 tag_filter")
            req_rows = [
                row
                for row in req_rows
                if tag in str(row.code or "").lower()
                or tag in str(row.name or "").lower()
                or tag in str(row.path or "").lower()
            ]
        elif data.request_ids:
            allowed = set(data.request_ids)
            req_rows = [row for row in req_rows if row.id in allowed]
        req_list = [cls._serialize_request(row) for row in req_rows]

        col_list: list[dict[str, Any]] = []
        if data.include_collections and mode == "collection":
            col_rows = await ApiAutoCollectionCRUD(auth).get_obj_list_crud(search=req_search)
            if data.collection_ids:
                allowed_cols = set(data.collection_ids)
                col_rows = [row for row in col_rows if row.id in allowed_cols]
            col_list = [
                {"id": row.id, "name": row.name, "code": row.code, "steps": row.steps}
                for row in col_rows
            ]

        payload = {
            "source": "ntesterc_apitest",
            "project_id": project_id,
            "requests": req_list,
            "collections": col_list,
        }
        headers: dict[str, str] = {"Content-Type": "application/json"}
        token = target.api_token_cipher or (target.extra or {}).get("bearer_token")
        if token:
            headers["Authorization"] = f"Bearer {token}"

        started = time.perf_counter()
        sync_status = "success"
        detail: dict[str, Any] = {}
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                response = await client.post(url, json=payload, headers=headers)
            detail = {
                "http_status": response.status_code,
                "body_preview": response.text[:2000],
            }
            if response.status_code >= 400:
                sync_status = "failed"
                raise CustomException(msg=f"同步推送失败，HTTP {response.status_code}")
        except CustomException:
            raise
        except Exception as exc:
            sync_status = "failed"
            detail = {"error": str(exc)}
            raise CustomException(msg=f"同步推送失败: {exc}") from exc
        finally:
            duration_sec = max(1, int(time.perf_counter() - started))
            target.last_sync_at = datetime.now()
            await auth.db.flush()
            summary = f"同步 {len(col_list)} 集合, {len(req_list)} 接口"
            await ApiAutoSyncRecordCRUD(auth).create_obj_crud(
                data=ApiAutoSyncRecordCreateSchema(
                    project_id=project_id,
                    sync_target_id=target.id,
                    source_name=data.source_name or "当前项目",
                    target_name=target.name or target.base_url,
                    sync_status=sync_status,
                    summary=summary,
                    duration_sec=duration_sec,
                    detail=detail,
                )
            )

        return detail

    @classmethod
    async def import_openapi_from_url_service(
        cls, auth: AuthSchema, project_id: int, data: ApiAutoSyncOpenApiImportSchema
    ) -> dict:
        await cls._ensure_project_exists(auth, project_id)
        return await ApiAutoToolService.import_swagger_url_service(
            auth,
            ApiAutoToolImportSwaggerUrlSchema(
                project_id=project_id,
                url=data.openapi_export_url,
                bearer_token=data.bearer_token,
                folder_id=data.folder_id,
                environment_name=data.environment_name,
            ),
        )

    @classmethod
    async def get_record_list_service(
        cls, auth: AuthSchema, project_id: int, limit: int = 50
    ) -> list[dict]:
        await cls._ensure_project_exists(auth, project_id)
        rows = await ApiAutoSyncRecordCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"id": "desc"}],
        )
        sliced = list(rows)[: max(1, min(limit, 200))]
        return [
            {
                "id": row.id,
                "source_name": row.source_name,
                "target_name": row.target_name,
                "sync_status": row.sync_status,
                "summary": row.summary,
                "duration_sec": row.duration_sec,
                "created_time": row.created_time,
            }
            for row in sliced
        ]
