# @author: ntesterc

from datetime import datetime
from typing import Any

import httpx

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..project.crud import ApiAutoProjectCRUD
from .crud import ApiAutoPortalCoverageCRUD
from .schema import (
    ApiAutoPortalCoverageCreateSchema,
    ApiAutoPortalCoverageOutSchema,
    ApiAutoPortalCoverageQueryParam,
    ApiAutoPortalCoverageUpdateSchema,
)


class ApiAutoPortalCoverageService:
    @staticmethod
    def _out(obj: Any) -> dict:
        return ApiAutoPortalCoverageOutSchema.model_validate(obj).model_dump()

    @classmethod
    async def get_list_service(
        cls, auth: AuthSchema, search: ApiAutoPortalCoverageQueryParam | None = None
    ) -> list[dict]:
        rows = await ApiAutoPortalCoverageCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"updated_time": "desc"}],
        )
        return [cls._out(row) for row in rows]

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await ApiAutoPortalCoverageCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="覆盖率报告不存在")
        return cls._out(obj)

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: ApiAutoPortalCoverageCreateSchema) -> dict:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=data.project_id)
        if not project:
            raise CustomException(msg="项目不存在")
        obj = await ApiAutoPortalCoverageCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建覆盖率报告失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: ApiAutoPortalCoverageUpdateSchema) -> dict:
        exist = await ApiAutoPortalCoverageCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="覆盖率报告不存在")
        obj = await ApiAutoPortalCoverageCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新覆盖率报告失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int]) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        await ApiAutoPortalCoverageCRUD(auth).delete_obj_crud(ids=ids)

    @classmethod
    def _parse_coverage_payload(cls, payload: Any, portal_type: str) -> dict[str, Any]:
        if not isinstance(payload, dict):
            return {"raw": payload}
        if portal_type == "jacoco":
            covered = payload.get("covered_lines") or payload.get("lineCovered") or payload.get("covered")
            total = payload.get("total_lines") or payload.get("lineTotal") or payload.get("total")
            if covered is not None and total:
                rate = round(float(covered) / float(total) * 100, 2)
                return {
                    "lines_covered": int(covered),
                    "lines_total": int(total),
                    "line_rate_pct": rate,
                    "branches_covered": payload.get("covered_branches") or payload.get("branchCovered"),
                    "branches_total": payload.get("total_branches") or payload.get("branchTotal"),
                }
        if portal_type == "sonar":
            return {
                "coverage_pct": payload.get("coverage") or payload.get("line_coverage"),
                "bugs": payload.get("bugs"),
                "vulnerabilities": payload.get("vulnerabilities"),
                "code_smells": payload.get("code_smells"),
            }
        return {"metrics": payload}

    @classmethod
    async def sync_service(cls, auth: AuthSchema, id: int) -> dict:
        row = await ApiAutoPortalCoverageCRUD(auth).get_obj_by_id_crud(id=id)
        if not row:
            raise CustomException(msg="覆盖率报告不存在")
        cfg = row.coverage_config if isinstance(row.coverage_config, dict) else {}
        path = str(cfg.get("metrics_path") or "/api/coverage/summary")
        url = f"{row.portal_url.rstrip('/')}{path}"
        headers = dict(cfg.get("headers") or {})
        try:
            async with httpx.AsyncClient(timeout=30.0, verify=False) as client:
                resp = await client.get(url, headers=headers)
                resp.raise_for_status()
                try:
                    payload = resp.json()
                except Exception:
                    payload = {"raw_text": resp.text[:4000]}
        except Exception as exc:
            raise CustomException(msg=f"同步 Portal 失败: {exc}") from exc

        summary = cls._parse_coverage_payload(payload, row.portal_type)
        summary["source_url"] = url
        summary["synced_at"] = datetime.now().isoformat(timespec="seconds")
        row.summary = summary
        row.last_sync_at = datetime.now()
        await auth.db.flush()
        return {"id": id, "summary": summary, "last_sync_at": row.last_sync_at.isoformat(timespec="seconds")}
