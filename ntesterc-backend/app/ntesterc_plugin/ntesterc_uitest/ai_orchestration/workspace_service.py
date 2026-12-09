# @author: ntesterc

"""UI AI草稿采纳、失败任务分析。"""

from __future__ import annotations

import json
import time
import uuid
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..case.crud import UiCaseCRUD
from ..case.schema import UiCaseCreateSchema
from ..case.service import UiCaseService
from ..engine.flow_normalizer import (
    default_flow_data,
    extract_case_items,
    extract_flow_source_from_content,
    flow_from_case_item,
    normalize_flow_payload,
    normalize_stored_flow_data,
)
from ..job.crud import UiJobCRUD
from .draft_service import UiAutoAiWorkspaceDraftService
from .workspace_draft.crud import UiAutoAiWorkspaceDraftCRUD
from .workspace_draft.schema import UiAutoAiWorkspaceDraftUpdateSchema


def _parse_json(raw: Any) -> dict[str, Any]:
    if isinstance(raw, dict):
        return raw
    if isinstance(raw, str) and raw.strip():
        try:
            parsed = json.loads(raw)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}
    return {}


class UiAutoAiWorkspaceService:
    @classmethod
    async def list_failed_jobs(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        keyword: str = "",
        limit: int = 50,
    ) -> dict[str, Any]:
        rows = await UiJobCRUD(auth).get_obj_list_crud(
            search={
                "project_id": ("eq", project_id),
                "job_status": ("eq", "failed"),
            },
            order_by=[{"id": "desc"}],
        )
        items: list[dict[str, Any]] = []
        for row in rows:
            if keyword and keyword not in str(row.name or ""):
                continue
            summary = _parse_json(row.result_summary)
            items.append(
                {
                    "job_id": row.id,
                    "name": row.name,
                    "case_id": row.case_id,
                    "job_status": row.job_status,
                    "error_message": summary.get("error") or summary.get("message") or "",
                    "created_time": str(row.created_time) if row.created_time else "",
                }
            )
            if len(items) >= max(1, min(limit, 200)):
                break
        return {"items": items, "total": len(items)}

    @classmethod
    async def get_failure_detail(cls, auth: AuthSchema, job_id: int) -> dict[str, Any]:
        job = await UiJobCRUD(auth).get_obj_by_id_crud(id=job_id)
        if not job:
            raise CustomException(msg="执行任务不存在")
        summary = _parse_json(job.result_summary)
        runtime = _parse_json(job.runtime_json)
        case = None
        if job.case_id:
            case_row = await UiCaseCRUD(auth).get_obj_by_id_crud(id=int(job.case_id))
            if case_row:
                case = {
                    "id": case_row.id,
                    "name": case_row.name,
                    "code": case_row.code,
                    "base_url": case_row.base_url,
                }
        return {
            "job_id": job.id,
            "project_id": job.project_id,
            "name": job.name,
            "case": case,
            "job_status": job.job_status,
            "result_summary": summary,
            "runtime": runtime,
            "analysis_hint": (
                "可将失败摘要与用例 flow_data/steps_json 一并提交给 ui-healer 子智能体进行修复。"
            ),
        }

    @classmethod
    async def adopt_draft(
        cls,
        auth: AuthSchema,
        *,
        draft_id: int,
        name: str | None = None,
        mark_active: bool = False,
        suite_id: int | None = None,
    ) -> dict[str, Any]:
        draft = await UiAutoAiWorkspaceDraftService.get_draft_detail(auth, draft_id)
        content = draft.get("content") or {}
        project_id = int(draft["project_id"])
        draft_type = str(draft["draft_type"])
        case_name = (name or draft.get("title") or f"AI-{draft_type}").strip()
        code = f"AI-{draft_type.upper()}-{int(time.time())}-{uuid.uuid4().hex[:6]}"

        base_url = str(content.get("base_url") or "")
        flow_data: str | None = None
        steps_json: str | None = None

        if draft_type == "flow":
            case_items = extract_case_items(content)
            if len(case_items) > 1:
                created_cases: list[dict[str, Any]] = []
                for index, case_item in enumerate(case_items):
                    item_name = str(case_item.get("name") or case_item.get("title") or f"{case_name}-{index + 1}")[:128]
                    item_code = f"{code}-{index + 1}"[:64]
                    item_flow = normalize_flow_payload(flow_from_case_item(case_item) or case_item)
                    item_flow_data = normalize_stored_flow_data(
                        json.dumps(item_flow, ensure_ascii=False),
                        base_url=base_url,
                    )
                    payload = UiCaseCreateSchema(
                        project_id=project_id,
                        name=item_name,
                        code=item_code,
                        browser_type=str(content.get("browser_type") or "chromium"),
                        case_status="active" if mark_active else "draft",
                        base_url=base_url or None,
                        suite_id=suite_id,
                        flow_data=item_flow_data,
                        description=f"由 AI 草稿 #{draft_id} 采纳（{index + 1}/{len(case_items)}）",
                    )
                    created_cases.append(await UiCaseService.create_service(auth=auth, data=payload))

                row = await UiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
                if row:
                    await UiAutoAiWorkspaceDraftCRUD(auth).update_obj_crud(
                        id=draft_id,
                        data=UiAutoAiWorkspaceDraftUpdateSchema(
                            project_id=row.project_id,
                            draft_type=row.draft_type,
                            source=row.source,
                            title=row.title,
                            batch_key=row.batch_key,
                            content=row.content or {},
                            session_id=row.session_id,
                            draft_status="adopted",
                        ),
                    )
                return {
                    "draft_id": draft_id,
                    "case": created_cases[0],
                    "cases": created_cases,
                    "case_count": len(created_cases),
                }

            flow_obj = extract_flow_source_from_content(content)
            if flow_obj is None:
                flow_obj = default_flow_data(base_url=base_url)
            else:
                flow_obj = normalize_flow_payload(flow_obj)
            flow_data = normalize_stored_flow_data(json.dumps(flow_obj, ensure_ascii=False), base_url=base_url)
        elif draft_type == "spec":
            script = content.get("script_content") or content.get("script") or ""
            relative_path = content.get("output_file")
            if script and not relative_path:
                from .playwright_spec_service import UiAutoAiPlaywrightSpecService

                file_info = await UiAutoAiPlaywrightSpecService.persist_spec_script(
                    auth,
                    project_id=project_id,
                    script_content=str(script),
                    title=case_name,
                    draft_id=draft_id,
                )
                relative_path = file_info["relative_path"]
            steps_json = json.dumps(
                {
                    "type": "playwright_spec",
                    "exec_mode": "playwright_spec",
                    "script": script,
                    "relative_path": relative_path,
                    "output_file": relative_path,
                },
                ensure_ascii=False,
            )
            flow_data = normalize_stored_flow_data(
                json.dumps(default_flow_data(base_url=base_url), ensure_ascii=False),
                base_url=base_url,
            )
        else:
            plan_md = content.get("markdown") or content.get("plan") or content.get("preview") or ""
            steps_json = json.dumps({"type": "test_plan", "markdown": plan_md}, ensure_ascii=False)
            flow_data = normalize_stored_flow_data(
                json.dumps(default_flow_data(base_url=base_url), ensure_ascii=False),
                base_url=base_url,
            )

        payload = UiCaseCreateSchema(
            project_id=project_id,
            name=case_name[:128],
            code=code[:64],
            browser_type=str(content.get("browser_type") or "chromium"),
            case_status="active" if mark_active else "draft",
            base_url=base_url or None,
            suite_id=suite_id,
            flow_data=flow_data,
            steps_json=steps_json,
            description=f"由 AI 草稿 #{draft_id} 采纳",
        )
        created = await UiCaseService.create_service(auth=auth, data=payload)

        row = await UiAutoAiWorkspaceDraftCRUD(auth).get_obj_by_id_crud(id=draft_id)
        if row:
            await UiAutoAiWorkspaceDraftCRUD(auth).update_obj_crud(
                id=draft_id,
                data=UiAutoAiWorkspaceDraftUpdateSchema(
                    project_id=row.project_id,
                    draft_type=row.draft_type,
                    source=row.source,
                    title=row.title,
                    batch_key=row.batch_key,
                    content=row.content or {},
                    session_id=row.session_id,
                    draft_status="adopted",
                ),
            )

        return {
            "draft_id": draft_id,
            "case": created,
        }

    @classmethod
    async def apply_repair_patch(
        cls,
        auth: AuthSchema,
        *,
        case_id: int,
        flow_data: str = "",
        steps_json: str = "",
        mark_active: bool = False,
    ) -> dict[str, Any]:
        if not flow_data and not steps_json:
            raise CustomException(msg="flow_data 与 steps_json 不能同时为空")
        case = await UiCaseCRUD(auth).get_obj_by_id_crud(id=case_id)
        if not case:
            raise CustomException(msg="用例不存在")
        if flow_data:
            try:
                json.loads(flow_data)
            except json.JSONDecodeError as exc:
                raise CustomException(msg="flow_data JSON 格式不正确") from exc
        if steps_json:
            try:
                json.loads(steps_json)
            except json.JSONDecodeError as exc:
                raise CustomException(msg="steps_json JSON 格式不正确") from exc

        from ..case.schema import UiCaseUpdateSchema

        payload = UiCaseUpdateSchema.model_validate(case, from_attributes=True)
        update_data = payload.model_copy(
            update={
                "flow_data": flow_data or payload.flow_data,
                "steps_json": steps_json or payload.steps_json,
                "case_status": "active" if mark_active else payload.case_status,
            }
        )
        updated = await UiCaseService.update_service(auth=auth, id=case_id, data=update_data)
        return {"case_id": case_id, "case": updated}

    @classmethod
    def _parse_playwright_spec_meta(cls, case: Any) -> dict[str, Any] | None:
        meta = _parse_json(case.steps_json)
        if meta.get("type") != "playwright_spec":
            return None
        relative_path = meta.get("relative_path") or meta.get("output_file")
        if not relative_path:
            return None
        return meta

    @classmethod
    async def run_case_job(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        case_id: int,
        job_name: str = "",
        headed: bool = False,
    ) -> dict[str, Any]:
        from ..job.schema import UiJobCreateSchema, UiJobExecuteSchema
        from ..job.service import UiJobService
        from ..job.crud import UiJobCRUD

        case = await UiCaseCRUD(auth).get_obj_by_id_crud(id=case_id)
        if not case or int(case.project_id) != project_id:
            raise CustomException(msg="用例不存在或不属于当前项目")
        name = (job_name or f"AI执行-{case.name}").strip()[:128]

        spec_meta = cls._parse_playwright_spec_meta(case)
        if spec_meta:
            job_obj = await UiJobCRUD(auth).create_obj_crud(
                data=UiJobCreateSchema(
                    project_id=project_id,
                    name=name,
                    case_id=case_id,
                    job_status="running",
                    description="Playwright spec 执行",
                )
            )
            if not job_obj:
                raise CustomException(msg="创建执行任务失败")
            from .playwright_spec_service import UiAutoAiPlaywrightSpecService
            from ..engine.run_service import finalize_playwright_spec_job

            relative_path = str(spec_meta.get("relative_path") or spec_meta.get("output_file"))
            result = await UiAutoAiPlaywrightSpecService.run_spec(
                auth,
                project_id=project_id,
                relative_path=relative_path,
                headed=headed,
            )
            finalize_playwright_spec_job(int(job_obj.id), result)
            updated = await UiJobCRUD(auth).get_obj_by_id_crud(id=int(job_obj.id))
            from ..job.schema import UiJobOutSchema

            return UiJobOutSchema.model_validate(updated).model_dump() if updated else result

        result = await UiJobService.execute_service(
            auth=auth,
            data=UiJobExecuteSchema(
                project_id=project_id,
                name=name,
                case_ids=[case_id],
                target="cloud",
            ),
            background_tasks=None,
        )
        return result

    @classmethod
    async def run_playwright_spec(
        cls,
        auth: AuthSchema,
        *,
        project_id: int,
        relative_path: str,
        job_name: str = "",
        headed: bool = False,
    ) -> dict[str, Any]:
        from ..job.crud import UiJobCRUD
        from ..job.schema import UiJobCreateSchema, UiJobOutSchema
        from ..engine.run_service import finalize_playwright_spec_job
        from .playwright_spec_service import UiAutoAiPlaywrightSpecService

        name = (job_name or f"Playwright-{relative_path}").strip()[:128]
        job_obj = await UiJobCRUD(auth).create_obj_crud(
            data=UiJobCreateSchema(
                project_id=project_id,
                name=name,
                case_id=None,
                job_status="running",
                description=f"Playwright spec: {relative_path}",
            )
        )
        if not job_obj:
            raise CustomException(msg="创建执行任务失败")
        result = await UiAutoAiPlaywrightSpecService.run_spec(
            auth,
            project_id=project_id,
            relative_path=relative_path,
            headed=headed,
        )
        finalize_playwright_spec_job(int(job_obj.id), result)
        updated = await UiJobCRUD(auth).get_obj_by_id_crud(id=int(job_obj.id))
        return UiJobOutSchema.model_validate(updated).model_dump() if updated else result
