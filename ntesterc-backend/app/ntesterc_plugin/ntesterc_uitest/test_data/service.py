# -*- coding: utf-8 -*-
# @author: ntesterc

import json
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import UiProjectCRUD
from .crud import UiTestDataDatasetCRUD, UiTestDataParamCRUD
from .schema import (
    UiTestDataDatasetCreateSchema,
    UiTestDataDatasetUpdateSchema,
    UiTestDataParamCreateSchema,
    UiTestDataParamUpdateSchema,
)

BUILTIN_PARAMS: list[dict[str, str]] = [
    {"name": "BASE_URL", "param_type": "string", "default_value": "", "description": "被测站点基础 URL"},
    {"name": "USERNAME", "param_type": "string", "default_value": "", "description": "登录用户名（建议从环境变量读取）"},
    {"name": "PASSWORD", "param_type": "string", "default_value": "", "description": "登录密码（建议从环境变量读取）"},
    {"name": "TIMEOUT_MS", "param_type": "number", "default_value": "30000", "description": "默认超时（毫秒）"},
    {"name": "BROWSER", "param_type": "string", "default_value": "chromium", "description": "浏览器类型"},
]


def _parse_json_list(raw: str | None) -> list[dict[str, Any]]:
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        return parsed if isinstance(parsed, list) else []
    except json.JSONDecodeError:
        return []


def _dataset_out(row: Any) -> dict[str, Any]:
    records = _parse_json_list(row.records_json)
    return {
        "id": row.id,
        "project_id": row.project_id,
        "name": row.name,
        "description": row.description or "",
        "fields_schema": _parse_json_list(row.fields_schema),
        "records": records,
        "record_count": len(records),
        "created_time": str(row.created_time) if row.created_time else "",
    }


def _param_out(row: Any) -> dict[str, Any]:
    return {
        "id": row.id,
        "project_id": row.project_id,
        "name": row.name,
        "param_type": row.param_type,
        "default_value": row.default_value or "",
        "description": row.description or "",
        "source": row.source or "custom",
        "created_time": str(row.created_time) if row.created_time else "",
    }


class UiTestDataService:
    @classmethod
    async def _ensure_project(cls, auth: AuthSchema, project_id: int) -> None:
        project = await UiProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="UI 项目不存在")

    @classmethod
    async def list_builtin_params(cls) -> dict[str, Any]:
        return {"items": BUILTIN_PARAMS}

    @classmethod
    async def list_datasets(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        keyword: str = "",
    ) -> dict[str, Any]:
        await cls._ensure_project(auth, project_id)
        rows = await UiTestDataDatasetCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"id": "desc"}],
        )
        items = [_dataset_out(row) for row in rows]
        if keyword:
            kw = keyword.lower()
            items = [item for item in items if kw in str(item.get("name", "")).lower()]
        return {"items": items, "total": len(items)}

    @classmethod
    async def get_dataset_detail(cls, auth: AuthSchema, dataset_id: int) -> dict[str, Any]:
        row = await UiTestDataDatasetCRUD(auth).get_obj_by_id_crud(id=dataset_id)
        if not row:
            raise CustomException(msg="数据集不存在")
        return _dataset_out(row)

    @classmethod
    async def create_dataset(cls, auth: AuthSchema, data: UiTestDataDatasetCreateSchema) -> dict[str, Any]:
        await cls._ensure_project(auth, data.project_id)
        row = await UiTestDataDatasetCRUD(auth).create_obj_crud(
            data={
                "project_id": data.project_id,
                "name": data.name.strip(),
                "description": data.description,
                "fields_schema": json.dumps(data.fields_schema or [], ensure_ascii=False),
                "records_json": json.dumps(data.records or [], ensure_ascii=False),
            }
        )
        if not row:
            raise CustomException(msg="创建数据集失败")
        return _dataset_out(row)

    @classmethod
    async def update_dataset(
        cls,
        auth: AuthSchema,
        dataset_id: int,
        data: UiTestDataDatasetUpdateSchema,
    ) -> dict[str, Any]:
        exist = await UiTestDataDatasetCRUD(auth).get_obj_by_id_crud(id=dataset_id)
        if not exist:
            raise CustomException(msg="数据集不存在")
        row = await UiTestDataDatasetCRUD(auth).update_obj_crud(
            id=dataset_id,
            data={
                "project_id": data.project_id,
                "name": data.name.strip(),
                "description": data.description,
                "fields_schema": json.dumps(data.fields_schema or [], ensure_ascii=False),
                "records_json": json.dumps(data.records or [], ensure_ascii=False),
            },
        )
        if not row:
            raise CustomException(msg="更新数据集失败")
        return _dataset_out(row)

    @classmethod
    async def delete_dataset(cls, auth: AuthSchema, dataset_id: int) -> None:
        exist = await UiTestDataDatasetCRUD(auth).get_obj_by_id_crud(id=dataset_id)
        if not exist:
            raise CustomException(msg="数据集不存在")
        await UiTestDataDatasetCRUD(auth).delete_obj_crud(ids=[dataset_id])

    @classmethod
    async def list_params(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        keyword: str = "",
    ) -> dict[str, Any]:
        await cls._ensure_project(auth, project_id)
        rows = await UiTestDataParamCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"id": "desc"}],
        )
        items = [_param_out(row) for row in rows]
        if keyword:
            kw = keyword.lower()
            items = [item for item in items if kw in str(item.get("name", "")).lower()]
        return {"items": items, "total": len(items), "builtin": BUILTIN_PARAMS}

    @classmethod
    async def create_param(cls, auth: AuthSchema, data: UiTestDataParamCreateSchema) -> dict[str, Any]:
        await cls._ensure_project(auth, data.project_id)
        row = await UiTestDataParamCRUD(auth).create_obj_crud(data=data)
        if not row:
            raise CustomException(msg="创建参数失败")
        return _param_out(row)

    @classmethod
    async def update_param(
        cls,
        auth: AuthSchema,
        param_id: int,
        data: UiTestDataParamUpdateSchema,
    ) -> dict[str, Any]:
        exist = await UiTestDataParamCRUD(auth).get_obj_by_id_crud(id=param_id)
        if not exist:
            raise CustomException(msg="参数不存在")
        row = await UiTestDataParamCRUD(auth).update_obj_crud(id=param_id, data=data)
        if not row:
            raise CustomException(msg="更新参数失败")
        return _param_out(row)

    @classmethod
    async def delete_param(cls, auth: AuthSchema, param_id: int) -> None:
        exist = await UiTestDataParamCRUD(auth).get_obj_by_id_crud(id=param_id)
        if not exist:
            raise CustomException(msg="参数不存在")
        await UiTestDataParamCRUD(auth).delete_obj_crud(ids=[param_id])

    @classmethod
    async def seed_builtin_params(cls, auth: AuthSchema, project_id: int) -> dict[str, Any]:
        await cls._ensure_project(auth, project_id)
        existing = await UiTestDataParamCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
        )
        existing_names = {str(row.name) for row in existing}
        created = 0
        for item in BUILTIN_PARAMS:
            if item["name"] in existing_names:
                continue
            await UiTestDataParamCRUD(auth).create_obj_crud(
                data=UiTestDataParamCreateSchema(
                    project_id=project_id,
                    name=item["name"],
                    param_type=item["param_type"],
                    default_value=item["default_value"],
                    description=item["description"],
                    source="builtin",
                )
            )
            created += 1
        return {"created": created}

    @classmethod
    async def resolve_project_variables(cls, auth: AuthSchema, project_id: int) -> dict[str, str]:
        """供执行引擎与 AI 编排读取项目级参数。"""
        await cls._ensure_project(auth, project_id)
        rows = await UiTestDataParamCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
        )
        values = {item["name"]: item.get("default_value", "") for item in BUILTIN_PARAMS}
        for row in rows:
            values[str(row.name)] = str(row.default_value or "")
        return values
