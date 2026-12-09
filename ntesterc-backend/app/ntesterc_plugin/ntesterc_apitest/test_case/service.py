# @author: ntesterc

import uuid
from collections import defaultdict
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..folder.crud import ApiAutoFolderCRUD
from ..project.crud import ApiAutoProjectCRUD
from ..request.crud import ApiAutoRequestCRUD
from ..run_log.runtime_service import ApiAutoRuntimeService
from .crud import ApiAutoTestCaseCRUD
from .schema import (
    ApiAutoTestCaseCreateSchema,
    ApiAutoTestCaseOutSchema,
    ApiAutoTestCasePagedQueryParam,
    ApiAutoTestCaseQueryParam,
    ApiAutoTestCaseRunSchema,
    ApiAutoTestCaseUpdateSchema,
)


class ApiAutoTestCaseService:
    """接口用例服务层"""

    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoTestCaseOutSchema.model_validate(obj).model_dump()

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
    async def _ensure_request_belongs(cls, auth: AuthSchema, project_id: int, request_id: int | None) -> None:
        if request_id is None:
            return
        request_obj = await ApiAutoRequestCRUD(auth).get_obj_by_id_crud(id=request_id)
        if not request_obj:
            raise CustomException(msg="接口不存在")
        if request_obj.project_id != project_id:
            raise CustomException(msg="接口不属于当前项目")

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoTestCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="接口用例不存在")
        return cls._out(obj)

    @classmethod
    async def get_list_service(
        cls,
        auth: AuthSchema,
        search: ApiAutoTestCaseQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> list[dict]:
        order = order_by or [{"updated_time": "desc"}]
        obj_list = await ApiAutoTestCaseCRUD(auth).get_obj_list_crud(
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
        search: ApiAutoTestCaseQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await ApiAutoTestCaseCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=ApiAutoTestCaseOutSchema,
        )
        result["items"] = [
            ApiAutoTestCaseOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoTestCaseCreateSchema) -> dict:
        await cls._ensure_project_exists(auth, data.project_id)
        await cls._ensure_folder_belongs(auth, data.project_id, data.folder_id)
        await cls._ensure_request_belongs(auth, data.project_id, data.request_id)
        if data.code:
            exist = await ApiAutoTestCaseCRUD(auth).get(project_id=data.project_id, code=data.code)
            if exist:
                raise CustomException(msg="同一项目下用例编码已存在")
        create_data = data.model_copy()
        if not create_data.code:
            create_data.code = f"TMP-{uuid.uuid4().hex[:12]}"
        obj = await ApiAutoTestCaseCRUD(auth).create_obj_crud(data=create_data)
        if not obj:
            raise CustomException(msg="创建接口用例失败")
        if data.code is None:
            code = f"TC-{data.project_id}-{obj.id:05d}"
            obj = await ApiAutoTestCaseCRUD(auth).update_obj_crud(
                id=obj.id,
                data=ApiAutoTestCaseUpdateSchema(**{**create_data.model_dump(), "code": code}),
            )
            if not obj:
                raise CustomException(msg="生成用例编码失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoTestCaseUpdateSchema) -> dict:
        exist = await ApiAutoTestCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="接口用例不存在")
        await cls._ensure_project_exists(auth, data.project_id)
        await cls._ensure_folder_belongs(auth, data.project_id, data.folder_id)
        await cls._ensure_request_belongs(auth, data.project_id, data.request_id)
        if data.code:
            other = await ApiAutoTestCaseCRUD(auth).get(project_id=data.project_id, code=data.code)
            if other and other.id != id:
                raise CustomException(msg="同一项目下用例编码已存在")
        obj = await ApiAutoTestCaseCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新接口用例失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoTestCaseCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    async def run_service(cls, auth: AuthSchema, id: int, data: ApiAutoTestCaseRunSchema) -> dict:
        exist = await ApiAutoTestCaseCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="接口用例不存在")
        return await ApiAutoRuntimeService.run_test_case(
            auth,
            id,
            environment_id=data.environment_id,
            extra_vars=data.extra_vars,
        )

    @classmethod
    def _match_keyword(cls, row: Any, keyword: str) -> bool:
        q = keyword.strip().lower()
        if not q:
            return True
        fields = [
            str(row.name or ""),
            str(row.code or ""),
            str(row.owner or ""),
            str(row.remark or ""),
            str(row.api_path or ""),
        ]
        return any(q in field.lower() for field in fields)

    @classmethod
    async def _folder_ids_with_subtree(
        cls, auth: AuthSchema, project_id: int, folder_id: int | None
    ) -> set[int] | None:
        if folder_id is None:
            return None
        folders = await ApiAutoFolderCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"id": "asc"}],
        )
        children_of: dict[int | None, list[int]] = defaultdict(list)
        for folder in folders:
            children_of[folder.parent_id].append(int(folder.id))

        result: set[int] = set()

        def walk(fid: int) -> None:
            result.add(fid)
            for child_id in children_of.get(fid, []):
                walk(child_id)

        walk(int(folder_id))
        return result

    @classmethod
    async def get_query_service(cls, auth: AuthSchema, query: ApiAutoTestCasePagedQueryParam) -> dict:
        project_id = None
        for key, value in query.__dict__.items():
            if key == "project_id" and value and value[1] is not None:
                project_id = int(value[1])
                break
        if project_id is None:
            raise CustomException(msg="项目ID不能为空")
        await cls._ensure_project_exists(auth, project_id)

        rows = await ApiAutoTestCaseCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"updated_time": "desc"}],
        )
        folder_id = None
        for key, value in query.__dict__.items():
            if key == "folder_id" and value and value[1] is not None:
                folder_id = int(value[1])
                break
        allowed_folders = None
        if folder_id is not None and query.include_subtree:
            allowed_folders = await cls._folder_ids_with_subtree(auth, project_id, folder_id)
        elif folder_id is not None:
            allowed_folders = {folder_id}

        keyword = None
        for key, value in query.__dict__.items():
            if key == "name" and value and value[1]:
                keyword = str(value[1])
                break

        filtered: list[Any] = []
        for row in rows:
            if allowed_folders is not None and row.folder_id not in allowed_folders:
                continue
            if query.priority and getattr(query, "priority", None) and query.priority[1]:
                if row.priority != query.priority[1]:
                    continue
            if query.case_status and query.case_status[1] and row.case_status != query.case_status[1]:
                continue
            if query.owner and query.owner[1] and (row.owner or "") != query.owner[1]:
                continue
            if query.method and query.method[1] and row.method != query.method[1]:
                continue
            if keyword and not cls._match_keyword(row, keyword):
                continue
            filtered.append(row)

        total = len(filtered)
        start = (query.page - 1) * query.page_size
        page_rows = filtered[start : start + query.page_size]
        return {
            "total": total,
            "data": [cls._out(row) for row in page_rows],
            "page": query.page,
            "page_size": query.page_size,
        }

    @classmethod
    async def get_tree_stats_service(cls, auth: AuthSchema, project_id: int) -> dict:
        await cls._ensure_project_exists(auth, project_id)
        folders = await ApiAutoFolderCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
            order_by=[{"sort_order": "asc"}, {"id": "asc"}],
        )
        children_of: dict[int | None, list[int]] = defaultdict(list)
        for folder in folders:
            children_of[folder.parent_id].append(int(folder.id))
        cases = await ApiAutoTestCaseCRUD(auth).get_obj_list_crud(
            search={"project_id": ("eq", project_id)},
        )
        direct: dict[int | None, int] = defaultdict(int)
        for case in cases:
            fid = int(case.folder_id) if case.folder_id is not None else None
            direct[fid] += 1
        memo: dict[int, int] = {}

        def sub_cnt(fid: int) -> int:
            if fid in memo:
                return memo[fid]
            total = direct.get(fid, 0)
            for child_id in children_of.get(fid, []):
                total += sub_cnt(child_id)
            memo[fid] = total
            return total

        folder_counts = {int(folder.id): sub_cnt(int(folder.id)) for folder in folders}
        total = sum(direct.values())
        uncategorized = int(direct.get(None, 0))
        return {
            "total": total,
            "uncategorized_count": uncategorized,
            "folder_counts": folder_counts,
        }
