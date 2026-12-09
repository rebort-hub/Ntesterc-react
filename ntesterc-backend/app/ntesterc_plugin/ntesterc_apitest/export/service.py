# @author: ntesterc

from __future__ import annotations

import json
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..collection.crud import ApiAutoCollectionCRUD
from ..environment.crud import ApiAutoEnvironmentCRUD
from ..project.crud import ApiAutoProjectCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..request.schema import ApiAutoRequestOutSchema
from .exporters import export_project_json, export_requests_as_openapi, export_requests_markdown


class ApiAutoExportService:
    """项目导出服务层"""

    @classmethod
    def _serialize_request(cls, obj: Any) -> dict:
        return ApiAutoRequestOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def export_project_service(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        export_format: str,
        base_url: str = "https://example.com",
    ) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

        env_rows = await ApiAutoEnvironmentCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"sort_order": "asc"}, {"id": "asc"}],
        )
        req_rows = await ApiAutoRequestCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"updated_time": "desc"}],
        )
        col_rows = await ApiAutoCollectionCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"updated_time": "desc"}],
        )

        env_list = [
            {
                "id": row.id,
                "name": row.name,
                "code": row.code,
                "base_url": row.base_url,
                "variables": row.variables,
                "verify_ssl": row.verify_ssl,
            }
            for row in env_rows
        ]
        req_list = [cls._serialize_request(row) for row in req_rows]
        col_list = [
            {"id": row.id, "name": row.name, "code": row.code, "steps": row.steps}
            for row in col_rows
        ]
        project_meta = {
            "id": project.id,
            "name": project.name,
            "description": project.description,
        }

        if export_format == "markdown":
            text = export_requests_markdown(project.name or "API", req_list)
            return {"format": "markdown", "content": text}
        if export_format == "project_json":
            text = export_project_json(project_meta, env_list, req_list, col_list)
            return {"format": "project_json", "content": text}

        spec = export_requests_as_openapi(project.name or "API", req_list, base_url=base_url)
        return {"format": "openapi", "content": json.dumps(spec, ensure_ascii=False, indent=2)}
