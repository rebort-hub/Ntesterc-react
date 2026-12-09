# -*- coding: utf-8 -*-
# @author: ntesterc

import json
from datetime import datetime
from typing import Any

from sqlalchemy import select

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..agent.local.service import UiLocalAgentService
from ..agent.model import UiAgentModel
from ..browser_remote.model import UiBrowserRemoteModel
from ..case.model import UiCaseModel
from ..engine.run_service import build_script_for_cases, spawn_cloud_job_in_background
from ..engine.script_builder import extract_script_from_case, extract_script_from_flow
from .crud import UiJobCRUD
from .model import UiJobModel
from .schema import (
    UiJobCreateSchema,
    UiJobExecuteSchema,
    UiJobOutSchema,
    UiJobQueryParam,
    UiJobRunSchema,
    UiJobUpdateSchema,
)

_TERMINAL_STEP_NAME = "执行结束"


class UiJobService:
    """执行任务服务层"""

    @classmethod
    def _job_field(cls, job: Any, name: str) -> Any:
        if isinstance(job, dict):
            return job.get(name)
        return getattr(job, name, None)

    @classmethod
    def _calc_job_progress(cls, job: Any) -> dict[str, int | float | None]:
        runtime = cls._parse_json(cls._job_field(job, "runtime_json"))
        dispatch = cls._parse_json(cls._job_field(job, "dispatch_json"))
        script = dispatch.get("script") or []
        steps = cls._normalize_steps(runtime)
        planned_steps = cls._planned_steps(dispatch)
        done = sum(
            1
            for row in steps
            if row["status"] == "done" and str(row.get("stepName") or "") != _TERMINAL_STEP_NAME
        )
        step_count = len(planned_steps) or (len(script) if isinstance(script, list) else 0)
        status = str(cls._job_field(job, "job_status") or "")

        if step_count <= 0:
            if status == "passed":
                percent: float | None = 100.0
            elif status in {"failed", "cancelled", "running", "pending"}:
                percent = 0.0
            else:
                percent = None
            return {
                "progress_percent": percent,
                "step_count": step_count or None,
                "done_steps": done or None,
            }

        return {
            "progress_percent": min(100.0, round(done / step_count * 1000) / 10),
            "step_count": step_count,
            "done_steps": done,
        }

    @classmethod
    def _enrich_job_out(cls, obj: Any) -> dict:
        data = UiJobOutSchema.model_validate(obj).model_dump()
        data.update(cls._calc_job_progress(obj))
        return data

    @staticmethod
    def _out(obj: Any) -> dict:
        return UiJobService._enrich_job_out(obj)

    @classmethod
    async def get_detail_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await UiJobCRUD(auth).get_obj_by_id_crud(id=id)
        if not obj:
            raise CustomException(msg="执行任务不存在")
        return cls._out(obj)

    @classmethod
    async def get_page_service(
        cls,
        auth: AuthSchema,
        page_no: int,
        page_size: int,
        search: UiJobQueryParam | None = None,
        order_by: list[dict[str, str]] | None = None,
    ) -> dict:
        offset = (page_no - 1) * page_size
        order = order_by or [{"updated_time": "desc"}]
        result = await UiJobCRUD(auth).page(
            offset=offset,
            limit=page_size,
            order_by=order,
            search=search.__dict__ if search else {},
            out_schema=UiJobOutSchema,
        )
        ids = [int(item["id"]) for item in result["items"] if item.get("id") is not None]
        obj_map: dict[int, Any] = {}
        if ids:
            rows = await auth.db.execute(select(UiJobModel).where(UiJobModel.id.in_(ids)))
            obj_map = {int(row.id): row for row in rows.scalars().all()}
        result["items"] = [
            cls._enrich_job_out(obj_map[int(item["id"])])
            if item.get("id") is not None and int(item["id"]) in obj_map
            else item
            for item in result["items"]
        ]
        return result

    @classmethod
    async def create_service(cls, auth: AuthSchema, data: UiJobCreateSchema) -> dict:
        obj = await UiJobCRUD(auth).create_obj_crud(data=data)
        if not obj:
            raise CustomException(msg="创建执行任务失败")
        return cls._out(obj)

    @classmethod
    async def update_service(cls, auth: AuthSchema, id: int, data: UiJobUpdateSchema) -> dict:
        exist = await UiJobCRUD(auth).get_obj_by_id_crud(id=id)
        if not exist:
            raise CustomException(msg="执行任务不存在")
        obj = await UiJobCRUD(auth).update_obj_crud(id=id, data=data)
        if not obj:
            raise CustomException(msg="更新执行任务失败")
        return cls._out(obj)

    @classmethod
    async def delete_service(cls, auth: AuthSchema, ids: list[int], *, permanent: bool = False) -> None:
        if not ids:
            raise CustomException(msg="删除ID不能为空")
        crud = UiJobCRUD(auth)
        if permanent:
            await crud.delete_obj_crud(ids=ids)
            return
        for job_id in ids:
            obj = await crud.get_obj_by_id_crud(id=job_id)
            if not obj:
                continue
            if obj.job_status in ("running", "pending"):
                raise CustomException(msg="执行中的任务不能删除，请等待结束后再操作")
        await crud.recycle_obj_crud(ids=ids)

    @classmethod
    async def restore_service(cls, auth: AuthSchema, id: int) -> dict:
        obj = await UiJobCRUD(auth).restore_obj_crud(id=id)
        if not obj:
            raise CustomException(msg="执行任务不存在或不在回收站")
        return cls._out(obj)

    @staticmethod
    def _parse_json(text: str | None) -> dict[str, Any]:
        if not text:
            return {}
        try:
            parsed = json.loads(text)
            return parsed if isinstance(parsed, dict) else {}
        except json.JSONDecodeError:
            return {}

    @classmethod
    async def _resolve_script_for_job(cls, auth: AuthSchema, job: Any) -> list[dict[str, Any]]:
        if not job.case_id:
            return []
        case_sql = select(UiCaseModel).where(
            UiCaseModel.id == job.case_id,
            UiCaseModel.is_deleted == False,  # noqa: E712
        )
        case_result = await auth.db.execute(case_sql)
        case = case_result.scalar_one_or_none()
        if not case:
            return []
        try:
            return await build_script_for_cases(auth.db, [int(job.case_id)])
        except CustomException:
            return extract_script_from_case(case.flow_data, case.steps_json)

    @classmethod
    async def _validate_local_instances(
        cls,
        auth: AuthSchema,
        instance_ids: list[int],
    ) -> tuple[list[UiAgentModel], dict[str, int]]:
        if not instance_ids:
            raise CustomException(msg="请选择至少一个执行节点")
        sql = select(UiAgentModel).where(
            UiAgentModel.id.in_(instance_ids),
            UiAgentModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        agents = list(result.scalars().all())
        found = {int(a.id) for a in agents}
        missing = [i for i in instance_ids if i not in found]
        if missing:
            raise CustomException(msg=f"浏览器实例不存在: {missing[0]}")
        offline = [a for a in agents if a.agent_status not in ("online", "busy")]
        if offline:
            raise CustomException(msg=f"执行节点「{offline[0].name}」未在线，请先在浏览器实例页启动 Agent")

        browser_type_map = {
            "chrome": 1,
            "chrome-headless": 1,
            "firefox": 2,
            "edge": 3,
            "edge-headless": 3,
            "safari": 4,
            "webkit": 4,
        }
        agent_browser_map: dict[str, int] = {}
        for agent in agents:
            code = browser_type_map.get(str(agent.browser_type or "chrome").lower(), 1)
            agent_browser_map[str(agent.id)] = code
        return agents, agent_browser_map

    @classmethod
    async def _validate_remote_browsers(
        cls,
        auth: AuthSchema,
        remote_ids: list[int],
    ) -> list[UiBrowserRemoteModel]:
        if not remote_ids:
            raise CustomException(msg="请选择远程浏览器")
        sql = select(UiBrowserRemoteModel).where(
            UiBrowserRemoteModel.id.in_(remote_ids),
            UiBrowserRemoteModel.is_deleted == False,  # noqa: E712
        )
        result = await auth.db.execute(sql)
        remotes = list(result.scalars().all())
        found = {int(item.id) for item in remotes}
        missing = [item_id for item_id in remote_ids if item_id not in found]
        if missing:
            raise CustomException(msg=f"远程浏览器不存在: {missing[0]}")
        disabled = [item for item in remotes if not item.is_active]
        if disabled:
            raise CustomException(msg=f"远程浏览器「{disabled[0].name}」未启用")
        unsupported = [item for item in remotes if str(item.endpoint_kind or "").lower() != "cdp"]
        if unsupported:
            raise CustomException(
                msg=f"远程浏览器「{unsupported[0].name}」为 {unsupported[0].endpoint_kind} 类型，任务执行当前仅支持 CDP"
            )
        empty = [item for item in remotes if not str(item.endpoint_url or "").strip()]
        if empty:
            raise CustomException(msg=f"远程浏览器「{empty[0].name}」未配置连接地址")
        return remotes

    @classmethod
    async def _dispatch_local(
        cls,
        auth: AuthSchema,
        job: Any,
        *,
        script: list[dict[str, Any]],
        options: UiJobRunSchema,
    ) -> None:
        instance_ids = list(options.browser_instance_ids or [])
        if options.agent_id and options.agent_id not in instance_ids:
            instance_ids.insert(0, int(options.agent_id))
        if not instance_ids and job.agent_id:
            instance_ids = [int(job.agent_id)]

        agents, agent_browser_map = await cls._validate_local_instances(auth, instance_ids)
        width = int(options.width or agents[0].viewport_width or 1920)
        height = int(options.height or agents[0].viewport_height or 1080)
        dispatch = UiLocalAgentService.build_dispatch_payload(
            instance_ids=instance_ids,
            script=script,
            browsers=options.browsers or [1],
            browser_run_mode=int(options.browser_run_mode or 1),
            width=width,
            height=height,
            agent_browser_map=agent_browser_map,
        )
        job.agent_id = instance_ids[0]
        job.dispatch_json = json.dumps(dispatch, ensure_ascii=False)

    @classmethod
    async def _dispatch_remote(
        cls,
        auth: AuthSchema,
        job: Any,
        *,
        script: list[dict[str, Any]],
        options: UiJobRunSchema,
        background_tasks: Any | None = None,
    ) -> None:
        remote_ids = list(options.browser_remote_ids or [])
        remotes = await cls._validate_remote_browsers(auth, remote_ids)
        remote = remotes[0]
        cdp_url = str(remote.endpoint_url or "").strip()
        browser_run_mode = int(options.browser_run_mode or 2)
        width = int(options.width or 1920)
        height = int(options.height or 1080)
        dispatch: dict[str, Any] = {
            "dispatchMode": "remote_cdp",
            "script": script,
            "browsers": [1],
            "browserRunMode": browser_run_mode,
            "width": width,
            "height": height,
            "cdpUrl": cdp_url,
            "browserRemoteId": int(remote.id),
            "browsersDone": [],
        }
        job.agent_id = None
        job.dispatch_json = json.dumps(dispatch, ensure_ascii=False)
        job.runtime_json = json.dumps({"runtimeLogs": [], "steps": []}, ensure_ascii=False)
        job.job_status = "running"
        await auth.db.flush()

        try:
            from playwright.async_api import async_playwright  # noqa: F401
        except ModuleNotFoundError as exc:
            job.job_status = "failed"
            await auth.db.flush()
            raise CustomException(
                msg="未安装 Playwright 执行环境，请在 backend 目录执行: "
                "uv add playwright && uv run python -m playwright install chromium"
            ) from exc

        if background_tasks is None:
            raise CustomException(msg="远程浏览器执行调度失败：缺少后台任务上下文")

        await auth.db.commit()
        background_tasks.add_task(
            spawn_cloud_job_in_background,
            int(job.id),
            int(job.project_id),
            script,
            [1],
            browser_run_mode,
            width,
            height,
            cdp_url,
        )

    @classmethod
    async def _dispatch_cloud(
        cls,
        auth: AuthSchema,
        job: Any,
        *,
        script: list[dict[str, Any]],
        options: UiJobRunSchema,
        background_tasks: Any | None = None,
    ) -> None:
        browsers = options.browsers or [1]
        browser_run_mode = int(options.browser_run_mode or 2)
        width = int(options.width or 1920)
        height = int(options.height or 1080)
        dispatch: dict[str, Any] = {
            "dispatchMode": "cloud",
            "script": script,
            "browsers": browsers,
            "browserRunMode": browser_run_mode,
            "width": width,
            "height": height,
            "browsersDone": [],
        }
        job.agent_id = None
        job.dispatch_json = json.dumps(dispatch, ensure_ascii=False)
        job.runtime_json = json.dumps({"runtimeLogs": [], "steps": []}, ensure_ascii=False)
        job.job_status = "running"
        await auth.db.flush()

        try:
            from playwright.async_api import async_playwright  # noqa: F401
        except ModuleNotFoundError as exc:
            job.job_status = "failed"
            await auth.db.flush()
            raise CustomException(
                msg="未安装 Playwright 执行环境，请在 backend 目录执行: "
                "uv add playwright && uv run python -m playwright install chromium"
            ) from exc

        if background_tasks is None:
            raise CustomException(msg="云端执行调度失败：缺少后台任务上下文")

        await auth.db.commit()
        background_tasks.add_task(
            spawn_cloud_job_in_background,
            int(job.id),
            int(job.project_id),
            script,
            browsers,
            browser_run_mode,
            width,
            height,
        )

    @classmethod
    async def run_service(
        cls,
        auth: AuthSchema,
        id: int,
        agent_id: int | None = None,
        options: UiJobRunSchema | None = None,
        background_tasks: Any | None = None,
    ) -> dict:
        job = await UiJobCRUD(auth).get_obj_by_id_crud(id=id)
        if not job:
            raise CustomException(msg="执行任务不存在")
        if job.job_status == "running":
            raise CustomException(msg="任务正在执行中")
        if job.job_status not in {"pending", "failed", "passed", "cancelled"}:
            raise CustomException(msg=f"当前状态 {job.job_status} 不可派发")

        run_opts = options or UiJobRunSchema()
        if agent_id is not None:
            run_opts.agent_id = agent_id
            if options is None:
                run_opts.target = "local"
        target = (run_opts.target or "cloud").lower()
        if target not in {"cloud", "local", "remote"}:
            raise CustomException(msg="执行环境无效，请使用 cloud、local 或 remote")

        script = await cls._resolve_script_for_job(auth, job)
        if not script:
            raise CustomException(msg="用例未配置可执行步骤，请先在编排页保存")

        job.job_status = "running"
        job.runtime_json = json.dumps({"runtimeLogs": [], "steps": []}, ensure_ascii=False)
        job.result_summary = json.dumps({"target": target}, ensure_ascii=False)

        if target == "local":
            await cls._dispatch_local(auth, job, script=script, options=run_opts)
        elif target == "remote":
            await cls._dispatch_remote(auth, job, script=script, options=run_opts, background_tasks=background_tasks)
        else:
            await cls._dispatch_cloud(
                auth, job, script=script, options=run_opts, background_tasks=background_tasks
            )

        await auth.db.flush()
        return cls._out(job)

    @classmethod
    async def execute_service(
        cls, auth: AuthSchema, data: UiJobExecuteSchema, background_tasks: Any | None = None
    ) -> dict:
        """创建任务并立即执行（对齐 N-Tester createUiExecution）。"""
        primary_case_id = int(data.case_ids[0])
        create_data = UiJobCreateSchema(
            project_id=data.project_id,
            name=data.name,
            case_id=primary_case_id,
            job_status="pending",
            description=data.description,
        )
        job_obj = await UiJobCRUD(auth).create_obj_crud(data=create_data)
        if not job_obj:
            raise CustomException(msg="创建执行任务失败")

        script = await build_script_for_cases(auth.db, [int(x) for x in data.case_ids])
        run_opts = UiJobRunSchema(
            target=data.target,
            browsers=data.browsers or [1],
            browser_run_mode=int(data.browser_run_mode or 2),
            browser_instance_ids=data.browser_instance_ids,
            browser_remote_ids=data.browser_remote_ids,
        )
        target = (data.target or "cloud").lower()
        job_obj.job_status = "running"
        job_obj.runtime_json = json.dumps({"runtimeLogs": [], "steps": []}, ensure_ascii=False)
        job_obj.result_summary = json.dumps(
            {"target": target, "caseIds": data.case_ids},
            ensure_ascii=False,
        )

        if target == "local":
            await cls._dispatch_local(auth, job_obj, script=script, options=run_opts)
        elif target == "remote":
            await cls._dispatch_remote(
                auth, job_obj, script=script, options=run_opts, background_tasks=background_tasks
            )
        else:
            await cls._dispatch_cloud(
                auth, job_obj, script=script, options=run_opts, background_tasks=background_tasks
            )

        await auth.db.flush()
        return cls._out(job_obj)

    @classmethod
    def _normalize_steps(cls, runtime: dict[str, Any]) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        for index, row in enumerate(runtime.get("steps") or [], start=1):
            if not isinstance(row, dict):
                continue
            status_code = int(row.get("status", 2))
            if status_code == 1:
                status = "done"
            elif status_code == 0:
                status = "fail"
            else:
                status = "running"
            items.append(
                {
                    "index": index,
                    "stepName": row.get("stepName") or f"步骤 {index}",
                    "status": status,
                    "log": row.get("log") or "",
                    "beforeImg": row.get("beforeImg") or "",
                    "afterImg": row.get("afterImg") or "",
                    "video": row.get("video") or "",
                    "trace": row.get("trace") or "",
                    "browser": row.get("browser"),
                    "caseId": row.get("caseId"),
                    "assertResult": row.get("assertResult") or [],
                    "time": row.get("time") or "",
                }
            )
        return items

    @classmethod
    def _planned_steps(cls, dispatch: dict[str, Any]) -> list[dict[str, Any]]:
        script = dispatch.get("script") or []
        if not isinstance(script, list):
            return []
        items: list[dict[str, Any]] = []
        for index, row in enumerate(script, start=1):
            if not isinstance(row, dict):
                continue
            if row.get("status") is False:
                continue
            items.append(
                {
                    "index": index,
                    "stepName": row.get("name") or row.get("component") or f"步骤 {index}",
                    "component": row.get("component") or "",
                }
            )
        return items

    @classmethod
    def _resolve_trace_url(cls, steps: list[dict[str, Any]]) -> str:
        for row in reversed(steps):
            trace = str(row.get("trace") or "").strip()
            if trace:
                return trace
        return ""

    @classmethod
    def _resolve_videos(cls, dispatch: dict[str, Any], steps: list[dict[str, Any]]) -> list[dict[str, Any]]:
        videos: list[dict[str, Any]] = []
        raw = dispatch.get("videos")
        if isinstance(raw, dict):
            for browser, url in raw.items():
                if url:
                    videos.append({"browser": browser, "url": str(url)})
        for row in steps:
            video = str(row.get("video") or "").strip()
            if video:
                videos.append(
                    {
                        "browser": row.get("browser"),
                        "url": video,
                        "stepName": row.get("stepName") or "",
                    }
                )
        deduped: list[dict[str, Any]] = []
        seen: set[str] = set()
        for item in videos:
            url = str(item.get("url") or "")
            if not url or url in seen:
                continue
            seen.add(url)
            deduped.append(item)
        return deduped

    @classmethod
    async def get_runtime_service(cls, auth: AuthSchema, id: int) -> dict[str, Any]:
        job = await UiJobCRUD(auth).get_obj_by_id_crud(id=id)
        if not job:
            raise CustomException(msg="执行任务不存在")
        runtime = cls._parse_json(job.runtime_json)
        dispatch = cls._parse_json(job.dispatch_json)
        script = dispatch.get("script") or []
        steps = cls._normalize_steps(runtime)
        planned_steps = cls._planned_steps(dispatch)
        done_count = sum(
            1
            for s in steps
            if s["status"] == "done" and str(s.get("stepName") or "") != "执行结束"
        )
        fail_count = sum(
            1
            for s in steps
            if s["status"] == "fail" and str(s.get("stepName") or "") != "执行结束"
        )
        step_count = len(planned_steps) or (len(script) if isinstance(script, list) else 0)
        return {
            "job": cls._out(job),
            "agentId": job.agent_id,
            "steps": steps,
            "plannedSteps": planned_steps,
            "logs": list(runtime.get("runtimeLogs") or []),
            "stepCount": step_count,
            "doneSteps": done_count,
            "failSteps": fail_count,
            "cancelled": bool(dispatch.get("cancelled")),
            "dispatchMode": dispatch.get("dispatchMode"),
            "videos": cls._resolve_videos(dispatch, steps),
            "traceUrl": cls._resolve_trace_url(steps),
        }

    @classmethod
    async def terminate_service(cls, auth: AuthSchema, id: int) -> dict[str, Any]:
        from ..engine.process_util import kill_process

        job = await UiJobCRUD(auth).get_obj_by_id_crud(id=id)
        if not job:
            raise CustomException(msg="执行任务不存在")
        if job.job_status not in {"running", "pending"}:
            raise CustomException(msg="任务未在运行中，无法终止")

        dispatch = cls._parse_json(job.dispatch_json)
        dispatch["cancelled"] = True

        if dispatch.get("dispatchMode") == "cloud":
            pid_list = [int(p) for p in (dispatch.get("pidList") or []) if p]
            stopped = sum(1 for pid in pid_list if kill_process(pid))
            dispatch["pidStopped"] = stopped
        else:
            agent_jobs = dict(dispatch.get("agentJobs") or {})
            for key, slot in list(agent_jobs.items()):
                if isinstance(slot, dict):
                    slot = dict(slot)
                    slot["state"] = "cancelled"
                    agent_jobs[str(key)] = slot
            dispatch["agentJobs"] = agent_jobs

        runtime = cls._parse_json(job.runtime_json)
        logs = list(runtime.get("runtimeLogs") or [])
        logs.append(
            {
                "time": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                "message": "用户已请求终止执行",
                "browser": 1,
            }
        )
        runtime["runtimeLogs"] = logs[-500:]

        job.job_status = "cancelled"
        job.dispatch_json = json.dumps(dispatch, ensure_ascii=False)
        job.runtime_json = json.dumps(runtime, ensure_ascii=False)
        summary = cls._parse_json(job.result_summary)
        summary.update({"terminated": True, "message": "用户终止"})
        job.result_summary = json.dumps(summary, ensure_ascii=False)
        await auth.db.flush()
        return {"id": job.id, "jobStatus": job.job_status}
