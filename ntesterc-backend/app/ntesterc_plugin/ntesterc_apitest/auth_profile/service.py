# @author: ntesterc

import uuid
from datetime import datetime
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..request.schema import ApiAutoRequestQueryParam
from ..run_log.crud import ApiAutoRunLogCRUD
from ..run_log.schema import ApiAutoRunLogQueryParam
from .crud import ApiAutoAuthProfileCRUD
from .schema import (
    ApiAutoAuthProfileCreateSchema,
    ApiAutoAuthProfileOutSchema,
    ApiAutoAuthProfileQueryParam,
    ApiAutoAuthProfileUpdateSchema,
)


def _auth_config_dict(config: Any) -> dict[str, Any]:
    return dict(config) if isinstance(config, dict) else {}


def _append_auth_operation_log(
    config: dict[str, Any],
    action: str,
    detail: str,
    operator: str = "系统",
) -> dict[str, Any]:
    logs = list(config.get("operation_log") or [])
    logs.insert(
        0,
        {
            "id": f"log_{int(datetime.now().timestamp() * 1000)}",
            "time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
            "action": action,
            "detail": detail,
            "operator": operator,
        },
    )
    config["operation_log"] = logs[:100]
    return config


class ApiAutoAuthProfileService:
    """鉴权配置服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoAuthProfileOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project_exists(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoAuthProfileCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="鉴权配置不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoAuthProfileQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> list[dict]:
        order = order_by or [{"updated_time": "desc"}]
        obj_list = await ApiAutoAuthProfileCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=order,
        )
        return [cls._out(o) for o in obj_list]

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: ApiAutoAuthProfileQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await ApiAutoAuthProfileCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=ApiAutoAuthProfileOutSchema,
        )
        result["items"] = [
            ApiAutoAuthProfileOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoAuthProfileCreateSchema) -> dict:
        await cls._ensure_project_exists(auth, data.project_id)
        create_data = data.model_copy()
        if create_data.code:
            exist = await ApiAutoAuthProfileCRUD(auth).get(project_id=data.project_id, code=create_data.code)
            if exist:
                raise CustomException(msg="同一项目下鉴权编码已存在")
        if not create_data.code:
            create_data.code = f"TMP-{uuid.uuid4().hex[:12]}"
        cfg = _auth_config_dict(create_data.config)
        operator = getattr(auth.user, "username", None) or getattr(auth.user, "name", None) or "当前用户"
        create_data.config = _append_auth_operation_log(cfg, "创建", create_data.name, operator)
        obj = await ApiAutoAuthProfileCRUD(auth).create_obj_crud(data=create_data)
        if not obj:
            raise CustomException(msg="创建鉴权配置失败")
        if data.code is None:
            code = f"AUTH-{data.project_id}-{obj.id:05d}"
            obj = await ApiAutoAuthProfileCRUD(auth).update_obj_crud(
                id=obj.id,
                data=ApiAutoAuthProfileUpdateSchema(**{**create_data.model_dump(), "code": code}),
            )
            if not obj:
                raise CustomException(msg="生成鉴权编码失败")
        return cls._out(obj)

    @classmethod
    async def update_service(
        cls, auth: AuthSchema, id: int, data: ApiAutoAuthProfileUpdateSchema
    ) -> dict:
        exist = await ApiAutoAuthProfileCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="鉴权配置不存在")
        await cls._ensure_project_exists(auth, data.project_id)
        update_data = data.model_copy()
        if not update_data.code:
            update_data.code = exist.code
        other = await ApiAutoAuthProfileCRUD(auth).get(project_id=data.project_id, code=update_data.code)
        if other and other.id != id:
            raise CustomException(msg="同一项目下鉴权编码已存在")
        cfg = _auth_config_dict(update_data.config if update_data.config is not None else exist.config)
        operator = getattr(auth.user, "username", None) or getattr(auth.user, "name", None) or "当前用户"
        update_data.config = _append_auth_operation_log(cfg, "更新", update_data.name, operator)
        obj = await ApiAutoAuthProfileCRUD(auth).update_obj_crud(id=id, data=update_data)
        if not obj:
            raise CustomException(msg="更新鉴权配置失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoAuthProfileCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def _linked_request_ids(
        cls, auth: AuthSchema, project_id: int, auth_profile_id: int, profile_config: Any
    ) -> set[int]:
        cfg = _auth_config_dict(profile_config)
        linked_ids: set[int] = set()
        for raw in cfg.get("linked_request_ids") or []:
            try:
                linked_ids.add(int(raw))
            except (TypeError, ValueError):
                continue
        search = ApiAutoRequestQueryParam(project_id=project_id)
        requests = await ApiAutoRequestCRUD(auth).get_obj_list_crud(search=search.__dict__)
        for req in requests:
            extra = req.extra_config if isinstance(req.extra_config, dict) else {}
            if extra.get("auth_profile_id") == auth_profile_id:
                linked_ids.add(int(req.id))
        return linked_ids

    @classmethod
    async def get_linked_requests_service(
        cls, auth: AuthSchema, project_id: int, auth_profile_id: int
    ) -> list[dict]:
        await cls._ensure_project_exists(auth, project_id)
        profile = await ApiAutoAuthProfileCRUD(auth).get_obj_by_id_crud(id=auth_profile_id)
        if not profile or profile.project_id != project_id:
            raise CustomException(msg="鉴权配置不存在")
        linked_ids = await cls._linked_request_ids(auth, project_id, auth_profile_id, profile.config)
        if not linked_ids:
            return []
        search = ApiAutoRequestQueryParam(project_id=project_id)
        requests = await ApiAutoRequestCRUD(auth).get_obj_list_crud(search=search.__dict__)
        out: list[dict] = []
        for req in requests:
            if req.id not in linked_ids:
                continue
            out.append(
                {
                    "id": req.id,
                    "name": req.name,
                    "method": req.method,
                    "url_path": req.path,
                }
            )
        return out

    @classmethod
    async def get_usage_records_service(
        cls, auth: AuthSchema, project_id: int, auth_profile_id: int, limit: int = 50
    ) -> list[dict]:
        await cls._ensure_project_exists(auth, project_id)
        profile = await ApiAutoAuthProfileCRUD(auth).get_obj_by_id_crud(id=auth_profile_id)
        if not profile or profile.project_id != project_id:
            raise CustomException(msg="鉴权配置不存在")
        linked_ids = await cls._linked_request_ids(auth, project_id, auth_profile_id, profile.config)
        if not linked_ids:
            return []
        search = ApiAutoRunLogQueryParam.build_search(project_id=project_id, run_type="request")
        logs = await ApiAutoRunLogCRUD(auth).get_obj_list_crud(
            search=search,
            order_by=[{"created_time": "desc"}],
            limit=limit * 3,
        )
        out: list[dict] = []
        for row in logs:
            if row.target_id not in linked_ids:
                continue
            snap = row.request_snapshot if isinstance(row.request_snapshot, dict) else {}
            if snap.get("auth_profile_id") not in (None, auth_profile_id):
                continue
            out.append(
                {
                    "id": row.id,
                    "request_id": row.target_id,
                    "request_name": row.target_name or f"请求 #{row.target_id}",
                    "run_status": row.run_status,
                    "duration_ms": row.duration_ms,
                    "created_at": row.created_time.strftime("%Y-%m-%d %H:%M:%S")
                    if row.created_time
                    else None,
                    "error_message": row.error_message,
                }
            )
            if len(out) >= limit:
                break
        return out

    @classmethod
    async def get_operation_logs_service(
        cls, auth: AuthSchema, project_id: int, auth_profile_id: int
    ) -> list[dict]:
        await cls._ensure_project_exists(auth, project_id)
        profile = await ApiAutoAuthProfileCRUD(auth).get_obj_by_id_crud(id=auth_profile_id)
        if not profile or profile.project_id != project_id:
            raise CustomException(msg="鉴权配置不存在")
        cfg = _auth_config_dict(profile.config)
        logs = cfg.get("operation_log") or []
        return list(logs) if isinstance(logs, list) else []
