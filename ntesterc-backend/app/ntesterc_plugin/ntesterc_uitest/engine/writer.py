# -*- coding: utf-8 -*-
"""执行结果回写协议与云端 Job 写入器。"""
from __future__ import annotations

import asyncio
import json
from datetime import datetime
from typing import Any, Optional, Protocol

from sqlalchemy import text

from app.ntesterc_core.ntesterc_database import db_session

from ..report.job_report import ensure_job_report_sync


class ExecutionResultWriter(Protocol):
    execution_id: int

    async def write_log(self, message: str, browser: int) -> None: ...

    async def write_result(
        self,
        name: str,
        log: str,
        browser: int,
        status: int,
        before_img: str,
        after_img: str,
        video: str,
        assert_result: list[dict[str, Any]],
        case_id: Optional[int],
        step_time: datetime,
        trace: str,
    ) -> None: ...

    async def run_end(self, browser: int) -> None: ...

    async def mark_execution_finished(
        self, browser: int, video: str = "", *, success: bool = True, message: str = ""
    ) -> None: ...


def _parse_json(text_value: str | None) -> dict[str, Any]:
    if not text_value:
        return {}
    try:
        parsed = json.loads(text_value)
        return parsed if isinstance(parsed, dict) else {}
    except json.JSONDecodeError:
        return {}


def _fmt_dt(dt: datetime) -> str:
    return dt.strftime("%Y-%m-%d %H:%M:%S")


class SyncJobWriter:
    """云端 Playwright 子进程将步骤/日志写入 uitest_job（raw SQL，避免子进程加载 ORM 关系）。"""

    def __init__(self, execution_id: int):
        self.execution_id = execution_id
        self._browser_stats: dict[int, dict[str, int]] = {}

    @property
    def result_id(self) -> str:
        return str(self.execution_id)

    def _fetch_job_row(self, session) -> dict[str, Any] | None:
        row = (
            session.execute(
                text(
                    "SELECT project_id, name, dispatch_json, runtime_json, job_status, result_summary "
                    "FROM uitest_job WHERE id = :id AND is_deleted = 0"
                ),
                {"id": self.execution_id},
            )
            .mappings()
            .first()
        )
        return dict(row) if row else None

    def _save_runtime(self, session, runtime: dict[str, Any]) -> None:
        session.execute(
            text("UPDATE uitest_job SET runtime_json = :runtime_json WHERE id = :id AND is_deleted = 0"),
            {"runtime_json": json.dumps(runtime, ensure_ascii=False), "id": self.execution_id},
        )

    def _save_dispatch_and_status(
        self,
        session,
        *,
        dispatch: dict[str, Any],
        job_status: str | None = None,
        result_summary: dict[str, Any] | None = None,
    ) -> None:
        params: dict[str, Any] = {
            "dispatch_json": json.dumps(dispatch, ensure_ascii=False),
            "id": self.execution_id,
        }
        sets = ["dispatch_json = :dispatch_json"]
        if job_status is not None:
            sets.append("job_status = :job_status")
            params["job_status"] = job_status
        if result_summary is not None:
            sets.append("result_summary = :result_summary")
            params["result_summary"] = json.dumps(result_summary, ensure_ascii=False)
        session.execute(
            text(f"UPDATE uitest_job SET {', '.join(sets)} WHERE id = :id AND is_deleted = 0"),
            params,
        )

    async def write_log(self, message: str, browser: int) -> None:
        for attempt in range(8):
            with db_session() as session:
                row = self._fetch_job_row(session)
                if not row:
                    if attempt < 7:
                        await asyncio.sleep(0.25)
                        continue
                    return
                runtime = _parse_json(row.get("runtime_json"))
                logs = list(runtime.get("runtimeLogs") or [])
                logs.append(
                    {
                        "time": _fmt_dt(datetime.now()),
                        "browser": browser,
                        "message": message,
                    }
                )
                runtime["runtimeLogs"] = logs[-500:]
                self._save_runtime(session, runtime)
                session.commit()
                return

    async def write_result(
        self,
        name: str,
        log: str,
        browser: int,
        status: int,
        before_img: str,
        after_img: str,
        video: str,
        assert_result: list[dict[str, Any]],
        case_id: Optional[int],
        step_time: datetime,
        trace: str,
    ) -> None:
        for attempt in range(8):
            with db_session() as session:
                row = self._fetch_job_row(session)
                if not row:
                    if attempt < 7:
                        await asyncio.sleep(0.25)
                        continue
                    return
                runtime = _parse_json(row.get("runtime_json"))
                steps = list(runtime.get("steps") or [])
                steps.append(
                    {
                        "stepName": name,
                        "log": log or "",
                        "status": status,
                        "browser": browser,
                        "beforeImg": before_img or "",
                        "afterImg": after_img or "",
                        "video": video or "",
                        "caseId": case_id,
                        "assertResult": assert_result or [],
                        "trace": trace or "",
                        "time": _fmt_dt(step_time),
                    }
                )
                runtime["steps"] = steps[-500:]
                self._save_runtime(session, runtime)
                session.commit()
                break
        else:
            return

        if name != "执行结束":
            stats = self._browser_stats.setdefault(browser, {"total": 0, "fail": 0})
            stats["total"] += 1
            if int(status) == 0:
                stats["fail"] += 1

    async def run_end(self, browser: int) -> None:
        stats = self._browser_stats.get(browser, {"total": 0, "fail": 0})
        fail = stats["fail"]
        await self.mark_execution_finished(browser, success=fail == 0)

    async def mark_execution_finished(
        self, browser: int, video: str = "", *, success: bool = True, message: str = ""
    ) -> None:
        with db_session() as session:
            row = self._fetch_job_row(session)
            if not row:
                return
            dispatch = _parse_json(row.get("dispatch_json"))
            runtime = _parse_json(row.get("runtime_json"))

            if video:
                videos = dict(dispatch.get("videos") or {})
                videos[str(browser)] = video
                dispatch["videos"] = videos

            browsers = {int(b) for b in (dispatch.get("browsers") or []) if b is not None}
            done = {int(b) for b in (dispatch.get("browsersDone") or []) if b is not None}
            done.add(int(browser))
            dispatch["browsersDone"] = sorted(done)

            job_status: str | None = None
            result_summary: dict[str, Any] | None = None
            all_done = not browsers or browsers.issubset(done)
            if all_done and str(row.get("job_status") or "") == "running":
                steps = list(runtime.get("steps") or [])
                has_fail = any(int(s.get("status", 1)) == 0 for s in steps if isinstance(s, dict))
                if dispatch.get("cancelled"):
                    job_status = "cancelled"
                elif has_fail or not success:
                    job_status = "failed"
                else:
                    job_status = "passed"
                result_summary = _parse_json(row.get("result_summary"))
                result_summary.update(
                    {
                        "success": not has_fail and success,
                        "message": message or "",
                        "finishedAt": datetime.now().isoformat(),
                    }
                )

            self._save_dispatch_and_status(
                session,
                dispatch=dispatch,
                job_status=job_status,
                result_summary=result_summary,
            )
            if job_status in {"passed", "failed"} and result_summary is not None:
                ensure_job_report_sync(
                    session,
                    job_id=self.execution_id,
                    project_id=int(row.get("project_id") or 0),
                    job_name=str(row.get("name") or ""),
                    status=job_status,
                    summary=result_summary,
                )
            session.commit()
