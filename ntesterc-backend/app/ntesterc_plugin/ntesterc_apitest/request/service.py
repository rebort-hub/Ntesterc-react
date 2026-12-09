# @author: ntesterc

import uuid
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..folder.crud import ApiAutoFolderCRUD
from ..project.crud import ApiAutoProjectCRUD
from ..run_log.runtime_service import ApiAutoRuntimeService
from .crud import ApiAutoRequestCRUD
from .schema import (
    ApiAutoRequestCreateSchema,
    ApiAutoRequestOutSchema,
    ApiAutoRequestQueryParam,
    ApiAutoRequestRunSchema,
    ApiAutoRequestUpdateSchema,
    ApiAutoRequestVersionOutSchema,
    ApiAutoRequestVersionTagSchema,
)
from .version_model import ApiAutoRequestVersionModel


class ApiAutoRequestService:
    """HTTP接口定义服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoRequestOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def _ensure_project_exists(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def _ensure_folder_belongs(cls, auth: AuthSchema, project_id: int, folder_id: int | None) -> None:
        if folder_id is None:
            return
        folder = await ApiAutoFolderCRUD(auth).get_obj_by_id_crud(id=folder_id)
        if not folder:
            raise CustomException(msg="目录不存在")
        if folder.project_id != project_id:
            raise CustomException(msg="目录不属于当前项目")

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="接口不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoRequestQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> list[dict]:
        order = order_by or [{"updated_time": "desc"}]
        obj_list = await ApiAutoRequestCRUD(auth).get_obj_list_crud(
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
        search: ApiAutoRequestQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await ApiAutoRequestCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=ApiAutoRequestOutSchema,
        )
        result["items"] = [
            ApiAutoRequestOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoRequestCreateSchema) -> dict:
        await cls._ensure_project_exists(auth, data.project_id)
        await cls._ensure_folder_belongs(auth, data.project_id, data.folder_id)
        if data.code:
            exist = await ApiAutoRequestCRUD(auth).get(project_id=data.project_id, code=data.code)
            if exist:
                raise CustomException(msg="同一项目下接口编码已存在")
        create_data = data.model_copy()
        if not create_data.code:
            create_data.code = f"TMP-{uuid.uuid4().hex[:12]}"
        obj = await ApiAutoRequestCRUD(auth).create_obj_crud(data=create_data)
        if not obj:
            raise CustomException(msg="创建接口失败")
        if data.code is None:
            code = f"REQ-{data.project_id}-{obj.id:05d}"
            obj = await ApiAutoRequestCRUD(auth).update_obj_crud(
                id=obj.id,
                data=ApiAutoRequestUpdateSchema(**{**create_data.model_dump(), "code": code}),
            )
            if not obj:
                raise CustomException(msg="生成接口编码失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoRequestUpdateSchema) -> dict:
        exist = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="接口不存在")
        await cls._ensure_project_exists(auth, data.project_id)
        await cls._ensure_folder_belongs(auth, data.project_id, data.folder_id)
        # 更新时前端常不传 code；用已有编码校验，避免 code=None 误匹配同项目任意接口
        check_code = (data.code or "").strip() or exist.code
        if check_code:
            other = await ApiAutoRequestCRUD(auth).get(project_id=data.project_id, code=check_code)
            if other and other.id != id:
                raise CustomException(msg="同一项目下接口编码已存在")
        obj = await ApiAutoRequestCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新接口失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoRequestCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def run_service(cls, auth: AuthSchema, id: int, data: ApiAutoRequestRunSchema) -> dict:
        exist = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="接口不存在")
        return await ApiAutoRuntimeService.run_request(
            auth,
            id,
            environment_id=data.environment_id,
            extra_vars=data.extra_vars,
            save_snapshot=data.save_snapshot,
            snapshot_tag=data.snapshot_tag,
            auth_profile_id=data.auth_profile_id,
        )

    @classmethod
    async def get_version_list_service(cls, auth: AuthSchema, request_id: int) -> list[dict]:
        request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=request_id)
        if not request_obj:
            raise CustomException(msg="接口不存在")
        from sqlalchemy import select

        sql = (
            select(ApiAutoRequestVersionModel)
            .where(
                ApiAutoRequestVersionModel.request_id == request_id,
                ApiAutoRequestVersionModel.is_deleted == False,  # noqa: E712
            )
            .order_by(ApiAutoRequestVersionModel.id.desc())
            .limit(200)
        )
        result = await auth.db.execute(sql)
        rows = result.scalars().all()
        return [
            {
                "id": row.id,
                "request_id": row.request_id,
                "version_tag": row.version_tag,
                "tag": row.version_tag,
                "created_time": row.created_time,
                "created_at": row.created_time,
            }
            for row in rows
        ]

    @classmethod
    async def get_version_detail_service(cls, auth: AuthSchema, version_id: int) -> dict:
        from sqlalchemy import select

        sql = select(ApiAutoRequestVersionModel).where(
            ApiAutoRequestVersionModel.id == version_id,
            ApiAutoRequestVersionModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        version = result.scalar_one_or_none()
        if not version:
            raise CustomException(msg="版本不存在")
        request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=version.request_id)
        if not request_obj:
            raise CustomException(msg="接口不存在")
        return ApiAutoRequestVersionOutSchema.model_validate(version).model_dump()

    @classmethod
    async def update_version_tag_service(
        cls, auth: AuthSchema, version_id: int, data: ApiAutoRequestVersionTagSchema
    ) -> dict:
        from sqlalchemy import select

        sql = select(ApiAutoRequestVersionModel).where(
            ApiAutoRequestVersionModel.id == version_id,
            ApiAutoRequestVersionModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        version = result.scalar_one_or_none()
        if not version:
            raise CustomException(msg="版本不存在")
        request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=version.request_id)
        if not request_obj:
            raise CustomException(msg="接口不存在")
        version.version_tag = data.tag
        await auth.db.flush()
        return ApiAutoRequestVersionOutSchema.model_validate(version).model_dump()

    @classmethod
    def _deep_diff(cls, left: Any, right: Any, path: str = "") -> list[dict]:
        out: list[dict] = []
        if type(left) is not type(right) and not (
            isinstance(left, (int, float)) and isinstance(right, (int, float))
        ):
            out.append({"path": path or "/", "left": left, "right": right})
            return out
        if isinstance(left, dict) and isinstance(right, dict):
            keys = set(left) | set(right)
            for key in sorted(keys):
                child_path = f"{path}.{key}" if path else key
                if key not in left:
                    out.append({"path": child_path, "left": None, "right": right[key]})
                elif key not in right:
                    out.append({"path": child_path, "left": left[key], "right": None})
                else:
                    out.extend(cls._deep_diff(left[key], right[key], child_path))
        elif isinstance(left, list) and isinstance(right, list):
            for index in range(max(len(left), len(right))):
                child_path = f"{path}[{index}]"
                if index >= len(left):
                    out.append({"path": child_path, "left": None, "right": right[index]})
                elif index >= len(right):
                    out.append({"path": child_path, "left": left[index], "right": None})
                else:
                    out.extend(cls._deep_diff(left[index], right[index], child_path))
        elif left != right:
            out.append({"path": path or "/", "left": left, "right": right})
        return out

    @classmethod
    async def compare_version_service(cls, auth: AuthSchema, left_id: int, right_id: int) -> dict:
        from sqlalchemy import select

        sql = select(ApiAutoRequestVersionModel).where(
            ApiAutoRequestVersionModel.id.in_([left_id, right_id]),
            ApiAutoRequestVersionModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        versions = {row.id: row for row in result.scalars().all()}
        left = versions.get(left_id)
        right = versions.get(right_id)
        if not left or not right:
            raise CustomException(msg="版本不存在")
        request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=left.request_id)
        if not request_obj:
            raise CustomException(msg="接口不存在")
        diffs = cls._deep_diff(left.snapshot or {}, right.snapshot or {})
        return {"left_id": left_id, "right_id": right_id, "diffs": diffs[:500]}
