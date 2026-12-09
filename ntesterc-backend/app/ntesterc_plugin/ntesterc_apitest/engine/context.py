# @author: ntesterc
"""执行上下文：跨步骤变量、提取结果、最近响应。"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any

from .template import expand_template, normalize_combo_texts, normalize_variable_rows


@dataclass
class ExecutionContext:
    """单次执行链路的共享上下文。"""

    variables: dict[str, str] = field(default_factory=dict)
    extracts: dict[str, str] = field(default_factory=dict)
    combo_texts: dict[str, str] = field(default_factory=dict)
    last_response: dict[str, Any] | None = None
    logs: list[str] = field(default_factory=list)

    @classmethod
    def create(
        cls,
        *,
        global_vars: Any = None,
        env_vars: Any = None,
        runtime_overrides: Any = None,
        combo_texts: Any = None,
        initial_extracts: dict[str, str] | None = None,
    ) -> ExecutionContext:
        merged: dict[str, str] = {}
        merged.update(normalize_variable_rows(global_vars))
        merged.update(normalize_variable_rows(env_vars))
        merged.update(normalize_variable_rows(runtime_overrides))
        ctx = cls(
            variables=merged,
            combo_texts=normalize_combo_texts(combo_texts),
            extracts=dict(initial_extracts or {}),
        )
        ctx._sync_extracts_to_variables()
        return ctx

    def _sync_extracts_to_variables(self) -> None:
        for key, value in self.extracts.items():
            self.variables[key] = value

    def merge_runtime_overrides(self, overrides: Any) -> None:
        self.variables.update(normalize_variable_rows(overrides))
        self._sync_extracts_to_variables()

    def merge_extracts(self, extracted: dict[str, str]) -> None:
        self.extracts.update(extracted)
        self._sync_extracts_to_variables()

    def expand(self, value: str) -> str:
        return expand_template(value, self.variables, self.combo_texts)

    def to_hook_ctx(self, response: dict[str, Any] | None = None) -> dict[str, Any]:
        return {
            "variables": dict(self.variables),
            "extracts": dict(self.extracts),
            "response": response or self.last_response,
            "logs": self.logs,
        }

    def apply_hook_result(self, hook_result: dict[str, Any]) -> None:
        hook_vars = hook_result.get("variables")
        if isinstance(hook_vars, dict):
            self.variables.update({str(k): "" if v is None else str(v) for k, v in hook_vars.items()})
        hook_extracts = hook_result.get("extracts")
        if isinstance(hook_extracts, dict):
            self.merge_extracts({str(k): "" if v is None else str(v) for k, v in hook_extracts.items()})
        hook_logs = hook_result.get("logs")
        if isinstance(hook_logs, list):
            self.logs.extend(str(x) for x in hook_logs)
