# @author: ntesterc
"""接口压测引擎：基于 httpx 异步并发，产出延迟分位数与错误率报告。"""

from __future__ import annotations

import asyncio
import statistics
import time
from typing import Any

from app.api.v1.ntesterc_system.auth.schema import AuthSchema

from ..auth_profile.crud import ApiAutoAuthProfileCRUD
from ..protocol.runners import execute_protocol_request
from ..run_log.runtime_service import ApiAutoRuntimeService


async def run_stress_job(
    auth: AuthSchema,
    request_obj: Any,
    *,
    environment_id: int | None = None,
    extra_vars: dict[str, Any] | None = None,
    auth_profile_id: int | None = None,
    concurrency: int,
    total_requests: int,
) -> dict[str, Any]:
    concurrency = max(1, min(concurrency, 500))
    total_requests = max(1, min(total_requests, 100_000))
    variables, env_row = await ApiAutoRuntimeService._load_variables(
        auth, request_obj.project_id, environment_id, extra_vars
    )
    auth_type = None
    auth_config = None
    if auth_profile_id is not None:
        profile = await ApiAutoAuthProfileCRUD(auth).get_obj_by_id_crud(id=auth_profile_id)
        if profile and profile.project_id == request_obj.project_id:
            auth_type = profile.auth_type
            auth_config = profile.config

    sem = asyncio.Semaphore(concurrency)
    latencies: list[int] = []
    errors: list[str] = []
    ok_count = 0
    fail_count = 0
    lock = asyncio.Lock()

    async def one(_index: int) -> None:
        nonlocal ok_count, fail_count
        async with sem:
            started = time.perf_counter()
            try:
                result = await execute_protocol_request(
                    protocol=getattr(request_obj, "protocol", None) or "http",
                    method=request_obj.method,
                    base_url=env_row.base_url if env_row else "",
                    path=request_obj.path,
                    headers=request_obj.headers,
                    query_params=request_obj.query_params,
                    body_type=request_obj.body_type,
                    body_content=request_obj.body_content,
                    timeout_sec=request_obj.timeout_sec,
                    verify_ssl=env_row.verify_ssl if env_row else True,
                    follow_redirects=request_obj.follow_redirects,
                    variables=variables,
                    auth_type=auth_type,
                    auth_config=auth_config,
                    base_url_override=request_obj.base_url_override,
                    extra_config=getattr(request_obj, "extra_config", None),
                )
                duration_ms = int((time.perf_counter() - started) * 1000)
                async with lock:
                    latencies.append(duration_ms)
                    if result.get("passed"):
                        ok_count += 1
                    else:
                        fail_count += 1
                        for err in result.get("assert_errors") or []:
                            errors.append(str(err)[:200])
                        if result.get("error"):
                            errors.append(str(result["error"])[:200])
            except Exception as exc:
                async with lock:
                    fail_count += 1
                    latencies.append(int((time.perf_counter() - started) * 1000))
                    errors.append(str(exc)[:200])

    wall_start = time.perf_counter()
    await asyncio.gather(*(asyncio.create_task(one(i)) for i in range(total_requests)))
    wall_ms = int((time.perf_counter() - wall_start) * 1000)

    latencies.sort()
    total = len(latencies) or 1

    def percentile(p: float) -> int:
        if not latencies:
            return 0
        idx = int(round((len(latencies) - 1) * p))
        return latencies[max(0, min(idx, len(latencies) - 1))]

    return {
        "summary": {
            "total_requests": total_requests,
            "concurrency": concurrency,
            "wall_duration_ms": wall_ms,
            "success": ok_count,
            "failed": fail_count,
            "error_rate": round(fail_count / total_requests, 6),
        },
        "latency_ms": {
            "min": latencies[0] if latencies else 0,
            "max": latencies[-1] if latencies else 0,
            "mean": round(statistics.mean(latencies), 3) if latencies else 0,
            "p50": percentile(0.50),
            "p90": percentile(0.90),
            "p95": percentile(0.95),
            "p99": percentile(0.99),
        },
        "sample_errors": errors[:20],
    }
