# -*- coding: utf-8 -*-
"""执行任务编排：加载用例 script → 解析元素 → 启动 Playwright 子进程。"""
from __future__ import annotations

import json
import multiprocessing
from datetime import datetime
from typing import Any

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.ntesterc_core.ntesterc_database import engine
from app.ntesterc_core.ntesterc_exceptions import CustomException

from ..report.job_report import ensure_job_report_sync

from ..case.model import UiCaseModel
from .element_resolver import resolve_script_elements
from .script_builder import (
    extract_script_from_case,
    merge_case_scripts,
    normalize_script_steps,
)


async def build_script_for_cases(db: AsyncSession, case_ids: list[int]) -> list[dict[str, Any]]:
    scripts: list[list[dict[str, Any]]] = []
    for cid in case_ids:
        sql = select(UiCaseModel).where(
            UiCaseModel.id == cid,
            UiCaseModel.is_deleted == False,  # noqa: E712
            UiCaseModel.is_recycled == False,  # noqa: E712
        )
        result = await db.execute(sql)
        row = result.scalar_one_or_none()
        if not row:
            raise CustomException(msg=f"用例不存在: {cid}")
        steps = extract_script_from_case(row.flow_data, row.steps_json)
        if not steps:
            raise CustomException(
                msg=f"用例「{row.name}」未配置可执行步骤，请先在编排页添加步骤并点击「保存编排」"
            )
        resolved = await resolve_script_elements(db, steps, menu_id=cid)
        scripts.append(normalize_script_steps(resolved))
    merged = merge_case_scripts(scripts)
    enabled = [s for s in merged if _step_enabled(s)]
    if not enabled:
        raise CustomException(msg="用例没有启用的步骤，请检查编排步骤是否已启用")
    return merged


def _step_enabled(step: dict[str, Any]) -> bool:
    status = step.get("status", True)
    if status is False:
        return False
    if status in (0, "0", "false", "False"):
        return False
    return True


def spawn_execution_processes(
    execution_id: int,
    project_id: int | None,
    script: list[dict[str, Any]],
    browsers: list[int],
    browser_run_mode: int,
    width: int | None,
    height: int | None,
    cdp_url: str = "",
) -> list[int]:
    """为每个浏览器启动独立子进程，返回 pid 列表。"""
    from .web_worker import run_web_task_in_process

    ctx = multiprocessing.get_context("spawn")
    pid_list: list[int] = []
    result_id = str(execution_id)
    for browser in browsers:
        payload = {
            "script": script,
            "result_id": result_id,
            "browser": int(browser),
            "width": width,
            "height": height,
            "cdp_url": (cdp_url or "").strip(),
        }
        proc = ctx.Process(
            target=run_web_task_in_process,
            args=(payload, int(browser_run_mode), execution_id, project_id),
            daemon=True,
        )
        proc.start()
        if proc.pid:
            pid_list.append(int(proc.pid))
    return pid_list


def spawn_cloud_job_in_background(
    job_id: int,
    project_id: int | None,
    script: list[dict[str, Any]],
    browsers: list[int],
    browser_run_mode: int,
    width: int | None,
    height: int | None,
    cdp_url: str = "",
) -> None:
    """HTTP 请求提交后再 spawn，确保子进程能读到已落库的任务记录。"""
    job_status: str | None = None
    spawn_error = ""
    try:
        pid_list = spawn_execution_processes(
            job_id,
            project_id,
            script,
            browsers,
            browser_run_mode,
            width,
            height,
            cdp_url,
        )
        if not pid_list:
            job_status = "failed"
            spawn_error = "执行进程启动失败，请检查 Playwright 是否已安装"
    except ModuleNotFoundError:
        pid_list = []
        job_status = "failed"
        spawn_error = (
            "未安装 Playwright 执行环境，请在 backend 目录执行: "
            "uv add playwright && uv run python -m playwright install chromium"
        )
    except Exception as exc:
        pid_list = []
        job_status = "failed"
        spawn_error = str(exc)

    with engine.begin() as conn:
        row = conn.execute(
            text(
                "SELECT project_id, name, dispatch_json FROM uitest_job "
                "WHERE id = :id AND is_deleted = 0"
            ),
            {"id": job_id},
        ).mappings().first()
        if not row:
            return
        dispatch = json.loads(row["dispatch_json"] or "{}")
        dispatch["pidList"] = pid_list
        if spawn_error:
            dispatch["spawnError"] = spawn_error
        params: dict[str, Any] = {
            "dispatch_json": json.dumps(dispatch, ensure_ascii=False),
            "id": job_id,
        }
        if job_status == "failed":
            conn.execute(
                text(
                    "UPDATE uitest_job SET dispatch_json = :dispatch_json, job_status = 'failed' "
                    "WHERE id = :id AND is_deleted = 0"
                ),
                params,
            )
            ensure_job_report_sync(
                conn,
                job_id=job_id,
                project_id=int(row["project_id"] or 0),
                job_name=str(row["name"] or ""),
                status="failed",
                summary={
                    "success": False,
                    "message": spawn_error,
                    "finishedAt": datetime.now().isoformat(),
                },
            )
        else:
            conn.execute(
                text("UPDATE uitest_job SET dispatch_json = :dispatch_json WHERE id = :id AND is_deleted = 0"),
                params,
            )


def finalize_playwright_spec_job(job_id: int, result: dict[str, Any]) -> None:
    """将 Playwright spec / pytest 执行结果写回任务记录。"""
    passed = bool(result.get("passed"))
    status = "passed" if passed else "failed"
    summary = {
        "success": passed,
        "runner": result.get("runner"),
        "command": result.get("command"),
        "stdout": result.get("stdout"),
        "stderr": result.get("stderr"),
        "error": result.get("error"),
        "spec_path": result.get("spec_path") or result.get("relative_path"),
        "finishedAt": datetime.now().isoformat(),
    }
    dispatch = {
        "dispatchMode": "playwright_spec",
        "relative_path": result.get("relative_path"),
        "runner": result.get("runner"),
    }
    runtime = {
        "runtimeLogs": [
            str(result.get("stdout") or ""),
            str(result.get("stderr") or ""),
            str(result.get("error") or ""),
        ],
        "steps": [
            {
                "stepName": "Playwright Spec",
                "status": 1 if passed else 0,
                "log": str(result.get("stdout") or result.get("error") or ""),
            }
        ],
    }
    with engine.begin() as conn:
        row = conn.execute(
            text(
                "SELECT project_id, name FROM uitest_job "
                "WHERE id = :id AND is_deleted = 0"
            ),
            {"id": job_id},
        ).mappings().first()
        if not row:
            return
        conn.execute(
            text(
                "UPDATE uitest_job SET job_status = :status, "
                "dispatch_json = :dispatch_json, runtime_json = :runtime_json, "
                "result_summary = :result_summary WHERE id = :id AND is_deleted = 0"
            ),
            {
                "status": status,
                "dispatch_json": json.dumps(dispatch, ensure_ascii=False),
                "runtime_json": json.dumps(runtime, ensure_ascii=False),
                "result_summary": json.dumps(summary, ensure_ascii=False),
                "id": job_id,
            },
        )
        ensure_job_report_sync(
            conn,
            job_id=job_id,
            project_id=int(row["project_id"] or 0),
            job_name=str(row["name"] or ""),
            status=status,
            summary=summary,
        )
