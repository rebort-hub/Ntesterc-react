# @author: ntesterc
"""场景集合执行：共享上下文、条件步骤、失败策略。"""

from __future__ import annotations

import asyncio
from typing import Any, Awaitable, Callable

from .context import ExecutionContext


def _evaluate_condition(condition: Any, ctx: ExecutionContext) -> bool:
    if not condition:
        return True
    if isinstance(condition, bool):
        return condition
    if not isinstance(condition, dict):
        return True
    variable = str(condition.get("variable") or condition.get("key") or "").strip()
    if not variable:
        return True
    actual = ctx.variables.get(variable, "")
    operator = str(condition.get("operator") or condition.get("op") or "eq").lower()
    expected = str(condition.get("expected") if condition.get("expected") is not None else condition.get("value") or "")
    if operator in {"eq", "equals"}:
        return actual == expected
    if operator in {"ne", "not_equals"}:
        return actual != expected
    if operator == "contains":
        return expected in actual
    if operator == "not_contains":
        return expected not in actual
    if operator == "exists":
        return bool(actual)
    if operator == "not_exists":
        return not bool(actual)
    return True


async def run_collection_pipeline(
    *,
    steps: list,
    ctx: ExecutionContext,
    run_step: Callable[[int, dict[str, Any], ExecutionContext], Awaitable[dict[str, Any]]],
    default_fail_fast: bool = True,
) -> dict[str, Any]:
    step_results: list[dict[str, Any]] = []
    total_duration = 0
    failed = False
    goto_index: int | None = None

    index = 0
    while index < len(steps):
        if goto_index is not None:
            index = goto_index
            goto_index = None
            if index < 0 or index >= len(steps):
                break

        step = steps[index]
        if not isinstance(step, dict):
            index += 1
            continue

        if step.get("enabled") is False:
            step_results.append({"step_index": index, "skipped": True, "reason": "disabled"})
            index += 1
            continue

        if not _evaluate_condition(step.get("condition"), ctx):
            step_results.append({"step_index": index, "skipped": True, "reason": "condition"})
            index += 1
            continue

        sleep_ms = int(step.get("sleep_ms") or 0)
        if sleep_ms > 0:
            await asyncio.sleep(sleep_ms / 1000)

        overrides = step.get("runtime_overrides") if isinstance(step.get("runtime_overrides"), dict) else None
        step_ctx = ExecutionContext.create(
            global_vars=ctx.variables,
            combo_texts=ctx.combo_texts,
            runtime_overrides=overrides,
            initial_extracts=ctx.extracts,
        )

        one = await run_step(index, step, step_ctx)
        ctx.variables = dict(step_ctx.variables)
        ctx.extracts = dict(step_ctx.extracts)
        ctx.logs.extend(step_ctx.logs)
        if step_ctx.last_response:
            ctx.last_response = step_ctx.last_response

        step_results.append(
            {
                "step_index": index,
                "request_id": step.get("request_id"),
                "step_name": step.get("name"),
                "result": one,
            }
        )
        total_duration += int(one.get("duration_ms") or 0)

        if not one.get("passed"):
            failed = True
            on_failure = str(step.get("on_failure") or ("stop" if default_fail_fast else "continue")).lower()
            if on_failure == "continue":
                index += 1
                continue
            if on_failure == "goto" and step.get("goto_step") is not None:
                try:
                    goto_index = int(step["goto_step"])
                except (TypeError, ValueError):
                    break
                index += 1
                continue
            break

        index += 1

    return {
        "step_count": len(step_results),
        "passed": not failed,
        "duration_ms": total_duration,
        "steps": step_results,
        "runtime_variables": dict(ctx.variables),
        "extracted_variables": dict(ctx.extracts),
    }
