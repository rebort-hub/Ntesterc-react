# @author: ntesterc

from __future__ import annotations

import json
import uuid
from pathlib import Path
from typing import Any

from fastapi import UploadFile

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_config.ntesterc_path_conf import UPLOAD_DIR
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_plugin.ntesterc_ai.ai_agent.service import AiAgentService
from app.ntesterc_plugin.ntesterc_apitest.project.crud import ApiAutoProjectCRUD
from app.ntesterc_plugin.ntesterc_apitest.test_case.schema import ApiAutoTestCaseCreateSchema
from app.ntesterc_plugin.ntesterc_apitest.test_case.service import ApiAutoTestCaseService
from app.ntesterc_plugin.ntesterc_apptest.case.schema import AppCaseCreateSchema
from app.ntesterc_plugin.ntesterc_apptest.case.service import AppCaseService
from app.ntesterc_plugin.ntesterc_apptest.project.crud import AppProjectCRUD
from app.ntesterc_plugin.ntesterc_project.project.crud import ProjectCRUD
from app.ntesterc_plugin.ntesterc_project.requirement.crud import RequirementCRUD
from app.ntesterc_plugin.ntesterc_project.test_case.schema import TestCaseCreateSchema
from app.ntesterc_plugin.ntesterc_project.test_case.service import TestCaseService
from app.ntesterc_plugin.ntesterc_project.test_case_module.crud import TestCaseModuleCRUD
from app.ntesterc_plugin.ntesterc_uitest.case.schema import UiCaseCreateSchema
from app.ntesterc_plugin.ntesterc_uitest.case.service import UiCaseService
from app.ntesterc_plugin.ntesterc_uitest.engine.flow_normalizer import default_flow_data, normalize_stored_flow_data
from app.ntesterc_plugin.ntesterc_uitest.project.crud import UiProjectCRUD

from .ai_engine import CaseGenerationAiEngine
from .automation_builder import (
    build_api_case_config,
    build_app_flow_payload,
    build_ui_flow_payload,
    get_automation_steps,
    get_draft_content,
    resolve_api_fields,
)
from .constants import (
    ADOPT_TARGET_API_AUTO,
    ADOPT_TARGET_APP_AUTO,
    ADOPT_TARGET_OPTIONS,
    ADOPT_TARGET_PROJECT,
    ADOPT_TARGET_UI_AUTO,
    DRAFT_STATUS_ADOPTED,
    DRAFT_STATUS_PENDING,
    DRAFT_STATUS_REJECTED,
    SOURCE_TYPE_FILE,
    SOURCE_TYPE_REQUIREMENT,
    SOURCE_TYPE_TEXT,
    TASK_STATUS_FAILED,
    TASK_STATUS_PENDING,
    TASK_STATUS_RUNNING,
    TASK_STATUS_SUCCEEDED,
    TEST_TYPE_OPTIONS,
)
from .crud import CaseGenerationDraftCRUD, CaseGenerationTaskCRUD
from .document_parser import extract_document_text
from .executor import schedule_case_generation_task
from .schema import (
    CaseGenerationAdoptSchema,
    CaseGenerationBootstrapSchema,
    CaseGenerationDraftOutSchema,
    CaseGenerationDraftQueryParam,
    CaseGenerationRejectSchema,
    CaseGenerationTaskCreateSchema,
    CaseGenerationTaskOutSchema,
    CaseGenerationTaskQueryParam,
    CaseGenerationUploadOutSchema,
)

CASE_GEN_UPLOAD_DIR = UPLOAD_DIR / "case_generation"
MAX_UPLOAD_BYTES = 20 * 1024 * 1024
SUPPORTED_EXTENSIONS = {".txt", ".md", ".markdown", ".pdf", ".docx", ".json"}


class CaseGenerationService:
    @classmethod
    async def bootstrap(cls, auth: AuthSchema) -> dict[str, Any]:
        ai_model_ready = False
        default_ai_model: str | None = None
        try:
            cfg = await CaseGenerationAiEngine.resolve_model_config(auth)
            ai_model_ready = True
            default_ai_model = f"{cfg.get('provider')}/{cfg.get('model')}"
        except CustomException:
            pass

        knowledge_datasets: list[dict[str, Any]] = []
        try:
            knowledge_datasets = await AiAgentService.list_available_knowledge_datasets_service(auth=auth)
        except Exception:
            knowledge_datasets = []

        return CaseGenerationBootstrapSchema(
            test_types=TEST_TYPE_OPTIONS,
            adopt_targets=ADOPT_TARGET_OPTIONS,
            max_upload_mb=20,
            supported_extensions=sorted(SUPPORTED_EXTENSIONS),
            ai_model_ready=ai_model_ready,
            default_ai_model=default_ai_model,
            knowledge_datasets=knowledge_datasets,
        ).model_dump()

    @classmethod
    async def _ensure_project(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="项目不存在")

    @classmethod
    async def upload_source_file(cls, auth: AuthSchema, file: UploadFile) -> dict[str, Any]:
        filename = (file.filename or "requirement.txt").strip()
        suffix = Path(filename).suffix.lower()
        if suffix not in SUPPORTED_EXTENSIONS:
            raise CustomException(msg=f"不支持的文件格式: {suffix or '未知'}")

        CASE_GEN_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        safe_name = f"{uuid.uuid4().hex}{suffix}"
        target = CASE_GEN_UPLOAD_DIR / safe_name
        content = await file.read()
        if len(content) > MAX_UPLOAD_BYTES:
            raise CustomException(msg="文件大小不能超过 20MB")
        target.write_bytes(content)

        try:
            text = extract_document_text(target, filename)
        except Exception as exc:
            target.unlink(missing_ok=True)
            raise CustomException(msg=f"文档解析失败: {exc!s}")

        rel_path = str(target.relative_to(UPLOAD_DIR)).replace("\\", "/")
        preview = text[:2000]
        return CaseGenerationUploadOutSchema(
            file_name=filename,
            file_path=rel_path,
            text_preview=preview,
            char_count=len(text),
        ).model_dump()

    @classmethod
    async def _resolve_requirement_text(
        cls,
        auth: AuthSchema,
        *,
        source_type: str,
        source_text: str | None,
        source_file_path: str | None,
        source_file_name: str | None,
        requirement_id: int | None,
    ) -> str:
        if source_type == SOURCE_TYPE_REQUIREMENT:
            if not requirement_id:
                raise CustomException(msg="请选择关联需求")
            req = await RequirementCRUD(auth).get_obj_by_id_crud(id=requirement_id)
            if not req:
                raise CustomException(msg="关联需求不存在")
            parts = [req.title or "", req.description or ""]
            return "\n\n".join(p for p in parts if p.strip()).strip()

        if source_type == SOURCE_TYPE_FILE:
            if not source_file_path:
                raise CustomException(msg="请先上传需求文档")
            file_path = UPLOAD_DIR / source_file_path.replace("/", "\\")
            if not file_path.exists():
                raise CustomException(msg="上传文件不存在，请重新上传")
            return extract_document_text(file_path, source_file_name or file_path.name)

        text = (source_text or "").strip()
        if not text:
            raise CustomException(msg="请输入需求描述或上传文档")
        return text

    @classmethod
    async def create_task_service(cls, auth: AuthSchema, data: CaseGenerationTaskCreateSchema) -> dict[str, Any]:
        await cls._ensure_project(auth, data.project_id)
        if data.module_id:
            module = await TestCaseModuleCRUD(auth).get_obj_by_id_crud(id=data.module_id)
            if not module or module.project_id != data.project_id:
                raise CustomException(msg="所属模块不存在")

        await CaseGenerationAiEngine.resolve_model_config(auth)

        dataset_ids = [str(item).strip() for item in (data.knowledge_dataset_ids or []) if str(item).strip()]
        task_crud = CaseGenerationTaskCRUD(auth)
        task = await task_crud.create_obj_crud(
            {
                "project_id": data.project_id,
                "requirement_id": data.requirement_id,
                "module_id": data.module_id,
                "title": data.title,
                "test_type": data.test_type,
                "source_type": data.source_type,
                "source_text": data.source_text,
                "source_file_name": data.source_file_name,
                "source_file_path": data.source_file_path,
                "knowledge_dataset_ids": dataset_ids or None,
                "task_status": TASK_STATUS_PENDING,
                "case_count": 0,
                "adopted_count": 0,
            }
        )
        if not task:
            raise CustomException(msg="创建生成任务失败")

        user_id = auth.user.id if auth.user else None
        await auth.db.commit()
        schedule_case_generation_task(task.id, user_id=user_id)
        return CaseGenerationTaskOutSchema.model_validate(task).model_dump()

    @classmethod
    async def run_task_service(cls, auth: AuthSchema, task_id: int) -> None:
        task_crud = CaseGenerationTaskCRUD(auth)
        task = await task_crud.get_obj_by_id_crud(id=task_id)
        if not task:
            return
        if task.task_status not in {TASK_STATUS_PENDING, TASK_STATUS_FAILED}:
            return

        await task_crud.update_obj_crud(task_id, {"task_status": TASK_STATUS_RUNNING, "error_message": None})
        await auth.db.flush()

        try:
            requirement_text = await cls._resolve_requirement_text(
                auth,
                source_type=task.source_type,
                source_text=task.source_text,
                source_file_path=task.source_file_path,
                source_file_name=task.source_file_name,
                requirement_id=task.requirement_id,
            )
            framework_hint = next(
                (item["framework"] for item in TEST_TYPE_OPTIONS if item["value"] == task.test_type),
                task.test_type,
            )
            cases, model_label = await CaseGenerationAiEngine.generate_cases(
                auth,
                title=task.title,
                test_type=task.test_type,
                requirement_content=requirement_text,
                framework_hint=framework_hint,
                knowledge_dataset_ids=task.knowledge_dataset_ids or [],
            )
            draft_crud = CaseGenerationDraftCRUD(auth)
            for idx, item in enumerate(cases, start=1):
                code = f"TC-GEN-{task.id:04d}-{idx:03d}"
                await draft_crud.create_obj_crud(
                    {
                        "task_id": task.id,
                        "project_id": task.project_id,
                        "title": item["title"],
                        "code_suggestion": code,
                        "priority": item.get("priority") or "P2",
                        "category": item.get("category") or "positive",
                        "test_type": task.test_type,
                        "preconditions": item.get("preconditions") or [],
                        "steps": item.get("steps") or [],
                        "expected_result": item.get("expected_result") or "",
                        "tags": item.get("tags") or [],
                        "content": item.get("content") or item,
                        "draft_status": DRAFT_STATUS_PENDING,
                    }
                )
            await task_crud.update_obj_crud(
                task_id,
                {
                    "task_status": TASK_STATUS_SUCCEEDED,
                    "ai_model": model_label,
                    "case_count": len(cases),
                    "source_text": requirement_text[:50000]
                    if task.source_type != SOURCE_TYPE_TEXT
                    else task.source_text,
                },
            )
        except Exception as exc:
            message = exc.msg if isinstance(exc, CustomException) else str(exc)
            await task_crud.update_obj_crud(
                task_id,
                {"task_status": TASK_STATUS_FAILED, "error_message": message[:2000]},
            )

    @classmethod
    async def get_task_detail_service(cls, auth: AuthSchema, id: int) -> dict[str, Any]:
        task = await CaseGenerationTaskCRUD(auth).get_obj_by_id_crud(id=id)
        if not task:
            raise CustomException(msg="生成任务不存在")
        return CaseGenerationTaskOutSchema.model_validate(task).model_dump()

    @classmethod
    async def get_task_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: CaseGenerationTaskQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await CaseGenerationTaskCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=CaseGenerationTaskOutSchema,
        )
        result["items"] = [
            CaseGenerationTaskOutSchema.model_validate(item).model_dump() for item in result["items"]
        ]
        return result

    @classmethod
    async def list_drafts_service(
        cls,
        auth: AuthSchema,
        search: CaseGenerationDraftQueryParam | None = None,
        limit: int = 200,
    ) -> dict[str, Any]:
        rows = await CaseGenerationDraftCRUD(auth).get_obj_list_crud(
            search=search.__dict__ if search else {},
            order_by=[{"id": "asc"}],
        )
        items = [
            CaseGenerationDraftOutSchema.model_validate(row).model_dump()
            for row in rows[: max(1, min(limit, 500))]
        ]
        return {"items": items, "total": len(items)}

    @classmethod
    def _map_test_type_to_case_type(cls, test_type: str) -> str:
        mapping = {
            "web": "ui",
            "api": "api",
            "mobile": "app",
            "harmonyos": "app",
            "performance": "performance",
            "security": "security",
        }
        return mapping.get(test_type, "functional")

    @classmethod
    def _build_ui_steps_json(cls, draft: Any) -> str:
        lines: list[str] = []
        if draft.preconditions:
            lines.append("## 前置条件")
            lines.extend(f"- {item}" for item in draft.preconditions)
            lines.append("")
        lines.append("## 测试步骤")
        for step in draft.steps or []:
            if not isinstance(step, dict):
                continue
            num = step.get("step_number") or len(lines)
            action = step.get("action") or ""
            expected = step.get("expected_result") or ""
            test_data = step.get("test_data") or ""
            line = f"{num}. {action}"
            if test_data:
                line += f"（数据：{test_data}）"
            if expected:
                line += f" → 预期：{expected}"
            lines.append(line)
        if draft.expected_result:
            lines.extend(["", "## 整体预期", draft.expected_result])
        return json.dumps(
            {"type": "test_plan", "markdown": "\n".join(lines), "source": "case_generation"},
            ensure_ascii=False,
        )

    @classmethod
    async def _ensure_ui_auto_project(cls, auth: AuthSchema, project_id: int) -> None:
        project = await UiProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="UI 自动化项目不存在，请先在 UI 自动化模块创建项目")

    @classmethod
    async def _ensure_app_auto_project(cls, auth: AuthSchema, project_id: int) -> None:
        project = await AppProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="APP 自动化项目不存在，请先在 APP 自动化模块创建项目")

    @classmethod
    async def _ensure_api_auto_project(cls, auth: AuthSchema, project_id: int) -> None:
        project = await ApiAutoProjectCRUD(auth).get_obj_by_id_crud(id=project_id)
        if not project:
            raise CustomException(msg="API 自动化项目不存在，请先在 API 自动化模块创建项目")

    @classmethod
    def _resolve_app_platform(cls, test_type: str) -> str:
        if test_type == "harmonyos":
            return "harmonyos"
        if test_type == "mobile":
            return "android"
        return "android"

    @classmethod
    async def _adopt_to_project(
        cls,
        auth: AuthSchema,
        draft: Any,
        task: Any,
        module_id: int | None,
        code: str,
    ) -> dict[str, Any]:
        payload = TestCaseCreateSchema(
            project_id=draft.project_id,
            requirement_id=task.requirement_id,
            module_id=module_id,
            title=draft.title,
            code=code,
            case_type=cls._map_test_type_to_case_type(draft.test_type),
            priority=draft.priority or "P2",
            precondition="\n".join(draft.preconditions or []),
            steps=draft.steps or [],
            expected_result=draft.expected_result,
            case_status="draft",
            automation_status="manual",
            status="0",
            description=f"AI生成 · {draft.category} · 任务#{draft.task_id}",
        )
        try:
            created = await TestCaseService.create_service(auth, payload)
        except CustomException:
            code = f"{code}-{uuid.uuid4().hex[:4]}"
            created = await TestCaseService.create_service(
                auth,
                payload.model_copy(update={"code": code}),
            )
        return {"target": ADOPT_TARGET_PROJECT, "ref_id": int(created["id"]), "title": draft.title}

    @classmethod
    async def _adopt_to_ui_auto(cls, auth: AuthSchema, draft: Any, code: str) -> dict[str, Any]:
        await cls._ensure_ui_auto_project(auth, int(draft.project_id))
        automation_steps = get_automation_steps(draft)
        content = get_draft_content(draft)
        base_url = str(content.get("base_url") or "")
        if automation_steps:
            flow_data, steps_json = build_ui_flow_payload(automation_steps, base_url=base_url)
        else:
            flow_data = normalize_stored_flow_data(
                json.dumps(default_flow_data(base_url=base_url), ensure_ascii=False),
                base_url=base_url,
            )
            steps_json = cls._build_ui_steps_json(draft)
        created = await UiCaseService.create_service(
            auth,
            UiCaseCreateSchema(
                project_id=draft.project_id,
                name=draft.title[:128],
                code=code[:64],
                browser_type="chromium",
                case_status="draft",
                priority=draft.priority or "P2",
                base_url=base_url or None,
                steps_json=steps_json,
                flow_data=flow_data,
                description=f"由用例生成任务 #{draft.task_id} 采纳",
            ),
        )
        return {"target": ADOPT_TARGET_UI_AUTO, "ref_id": int(created["id"]), "title": draft.title}

    @classmethod
    async def _adopt_to_app_auto(cls, auth: AuthSchema, draft: Any, code: str) -> dict[str, Any]:
        await cls._ensure_app_auto_project(auth, int(draft.project_id))
        automation_steps = get_automation_steps(draft)
        flow_data: str | None = None
        steps_json = cls._build_ui_steps_json(draft)
        if automation_steps:
            flow_data, steps_json = build_app_flow_payload(automation_steps)
        created = await AppCaseService.create_service(
            auth,
            AppCaseCreateSchema(
                project_id=draft.project_id,
                name=draft.title[:128],
                code=code[:64],
                platform=cls._resolve_app_platform(str(draft.test_type or "")),
                case_status="draft",
                steps_json=steps_json,
                flow_data=flow_data,
                description=f"由用例生成任务 #{draft.task_id} 采纳",
            ),
        )
        return {"target": ADOPT_TARGET_APP_AUTO, "ref_id": int(created["id"]), "title": draft.title}

    @classmethod
    async def _adopt_to_api_auto(cls, auth: AuthSchema, draft: Any, code: str) -> dict[str, Any]:
        await cls._ensure_api_auto_project(auth, int(draft.project_id))
        automation_steps = get_automation_steps(draft)
        if automation_steps:
            api_fields = resolve_api_fields(draft, automation_steps)
            case_config = build_api_case_config(draft, automation_steps)
        else:
            api_fields = {"method": "GET", "path": "/"}
            case_config = {
                "source": "case_generation",
                "category": draft.category,
                "preconditions": draft.preconditions or [],
                "steps": draft.steps or [],
                "expected_result": draft.expected_result,
                "tags": draft.tags or [],
            }
        created = await ApiAutoTestCaseService.create_service(
            auth,
            ApiAutoTestCaseCreateSchema(
                project_id=draft.project_id,
                name=draft.title,
                code=code,
                api_path=api_fields["path"],
                method=api_fields["method"],
                priority=draft.priority or "P2",
                case_status="draft",
                remark=f"由用例生成任务 #{draft.task_id} 采纳",
                case_config=case_config,
            ),
        )
        return {"target": ADOPT_TARGET_API_AUTO, "ref_id": int(created["id"]), "title": draft.title}

    @classmethod
    async def adopt_drafts_service(cls, auth: AuthSchema, data: CaseGenerationAdoptSchema) -> dict[str, Any]:
        adopt_target = data.adopt_target or ADOPT_TARGET_PROJECT
        allowed_targets = {
            ADOPT_TARGET_PROJECT,
            ADOPT_TARGET_UI_AUTO,
            ADOPT_TARGET_APP_AUTO,
            ADOPT_TARGET_API_AUTO,
        }
        if adopt_target not in allowed_targets:
            raise CustomException(msg="不支持的采纳目标")

        draft_crud = CaseGenerationDraftCRUD(auth)
        adopted: list[dict[str, Any]] = []
        for draft_id in data.draft_ids:
            draft = await draft_crud.get_obj_by_id_crud(id=draft_id)
            if not draft or draft.draft_status != DRAFT_STATUS_PENDING:
                continue
            task = await CaseGenerationTaskCRUD(auth).get_obj_by_id_crud(id=draft.task_id)
            if not task:
                continue

            module_id = data.module_id or task.module_id
            if adopt_target == ADOPT_TARGET_PROJECT and module_id:
                module = await TestCaseModuleCRUD(auth).get_obj_by_id_crud(id=module_id)
                if not module or module.project_id != draft.project_id:
                    raise CustomException(msg="采纳目标模块不存在")

            code = draft.code_suggestion or f"TC-GEN-{draft.task_id}-{draft.id}"
            if adopt_target == ADOPT_TARGET_PROJECT:
                result = await cls._adopt_to_project(auth, draft, task, module_id, code)
            elif adopt_target == ADOPT_TARGET_UI_AUTO:
                result = await cls._adopt_to_ui_auto(auth, draft, code)
            elif adopt_target == ADOPT_TARGET_APP_AUTO:
                result = await cls._adopt_to_app_auto(auth, draft, code)
            else:
                result = await cls._adopt_to_api_auto(auth, draft, code)

            update_data: dict[str, Any] = {
                "draft_status": DRAFT_STATUS_ADOPTED,
                "adopted_target": adopt_target,
                "adopted_ref_id": result["ref_id"],
            }
            if adopt_target == ADOPT_TARGET_PROJECT:
                update_data["adopted_case_id"] = result["ref_id"]
            await draft_crud.update_obj_crud(draft.id, update_data)
            adopted.append({"draft_id": draft.id, **result})

        if not adopted:
            raise CustomException(msg="没有可采纳的草稿")

        first_draft = await draft_crud.get_obj_by_id_crud(id=adopted[0]["draft_id"])
        if first_draft:
            task = await CaseGenerationTaskCRUD(auth).get_obj_by_id_crud(id=first_draft.task_id)
            if task:
                await CaseGenerationTaskCRUD(auth).update_obj_crud(
                    task.id,
                    {"adopted_count": int(task.adopted_count or 0) + len(adopted)},
                )
        return {"adopted": adopted, "count": len(adopted), "adopt_target": adopt_target}

    @classmethod
    async def reject_drafts_service(cls, auth: AuthSchema, data: CaseGenerationRejectSchema) -> None:
        draft_crud = CaseGenerationDraftCRUD(auth)
        for draft_id in data.draft_ids:
            draft = await draft_crud.get_obj_by_id_crud(id=draft_id)
            if not draft or draft.draft_status != DRAFT_STATUS_PENDING:
                continue
            await draft_crud.update_obj_crud(draft.id, {"draft_status": DRAFT_STATUS_REJECTED})
