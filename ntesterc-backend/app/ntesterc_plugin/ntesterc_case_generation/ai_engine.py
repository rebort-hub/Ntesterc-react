# @author: ntesterc

from __future__ import annotations

import json
import re
from typing import Any

from app.api.v1.ntesterc_auth.schema import AuthSchema
from app.ntesterc_core.ntesterc_exceptions import CustomException
from app.ntesterc_core.ntesterc_logging import log
from app.ntesterc_plugin.ntesterc_ai.agno.agno_provider import AgnoProvider
from app.ntesterc_plugin.ntesterc_ai.ai_chat.service import AiChatService

from .automation_builder import automation_steps_to_manual_steps
from .constants import TEST_TYPE_LABELS
from .prompts import AUTOMATION_TEST_TYPES, resolve_prompt_bundle


def _extract_json_array(text: str) -> list[dict[str, Any]]:
    raw = (text or "").strip()
    if not raw:
        return []
    try:
        parsed = json.loads(raw)
        if isinstance(parsed, dict):
            for key in ("test_cases", "cases", "items"):
                if isinstance(parsed.get(key), list):
                    return [item for item in parsed[key] if isinstance(item, dict)]
            return [parsed]
        if isinstance(parsed, list):
            return [item for item in parsed if isinstance(item, dict)]
    except json.JSONDecodeError:
        pass

    match = re.search(r"\[[\s\S]*\]", raw)
    if match:
        try:
            parsed = json.loads(match.group(0))
            if isinstance(parsed, list):
                return [item for item in parsed if isinstance(item, dict)]
        except json.JSONDecodeError:
            pass
    return []


def _normalize_priority(value: Any) -> str:
    key = str(value or "P2").strip().upper()
    if key in {"P0", "P1", "P2", "P3"}:
        return key
    aliases = {
        "CRITICAL": "P0",
        "HIGH": "P1",
        "MEDIUM": "P2",
        "LOW": "P3",
    }
    return aliases.get(key, "P2")


def _normalize_manual_steps(steps_raw: Any) -> list[dict[str, Any]]:
    steps: list[dict[str, Any]] = []
    if not isinstance(steps_raw, list):
        return steps
    for step_idx, step in enumerate(steps_raw, start=1):
        if not isinstance(step, dict):
            continue
        steps.append(
            {
                "step_number": step.get("step_number") or step_idx,
                "action": str(step.get("action") or ""),
                "expected_result": str(step.get("expected_result") or ""),
                "test_data": str(step.get("test_data") or ""),
            }
        )
    return steps


def _normalize_automation_steps(steps_raw: Any) -> list[dict[str, Any]]:
    if not isinstance(steps_raw, list):
        return []
    return [dict(step) for step in steps_raw if isinstance(step, dict) and step.get("action")]


def normalize_generated_cases(raw_items: list[dict[str, Any]], test_type: str) -> list[dict[str, Any]]:
    is_automation = test_type in AUTOMATION_TEST_TYPES
    cases: list[dict[str, Any]] = []
    for idx, item in enumerate(raw_items, start=1):
        title = str(item.get("title") or f"生成用例 {idx}").strip()
        if not title:
            continue

        automation_steps = _normalize_automation_steps(item.get("automation_steps"))
        manual_steps = _normalize_manual_steps(item.get("steps"))
        if is_automation:
            if not automation_steps:
                continue
            if not manual_steps:
                manual_steps = automation_steps_to_manual_steps(automation_steps, test_type)

        if not is_automation and not manual_steps:
            continue

        content: dict[str, Any] = {
            "description": str(item.get("description") or ""),
            "generation_mode": "automation" if is_automation else "manual",
        }
        if is_automation:
            content["automation_steps"] = automation_steps
            if item.get("base_url"):
                content["base_url"] = str(item.get("base_url"))
            if item.get("package_name"):
                content["package_name"] = str(item.get("package_name"))
            if test_type == "api":
                for key in ("method", "path", "headers", "body", "expected_status", "assertion"):
                    if item.get(key) is not None:
                        content[key] = item.get(key)

        cases.append(
            {
                "title": title,
                "description": str(item.get("description") or ""),
                "priority": _normalize_priority(item.get("priority")),
                "category": str(item.get("category") or "positive"),
                "test_type": test_type,
                "preconditions": [
                    str(p) for p in (item.get("preconditions") or []) if str(p).strip()
                ]
                if isinstance(item.get("preconditions"), list)
                else [],
                "steps": manual_steps,
                "tags": [str(t) for t in (item.get("tags") or []) if str(t).strip()]
                if isinstance(item.get("tags"), list)
                else [],
                "expected_result": str(item.get("expected_result") or ""),
                "content": content,
            }
        )
    return cases


class CaseGenerationAiEngine:
    """Ntesterc平台 AI 用例生成引擎。"""

    @classmethod
    async def resolve_model_config(cls, auth: AuthSchema) -> dict[str, str]:
        return await AiChatService.resolve_default_llm_config(auth)

    @classmethod
    async def generate_cases(
        cls,
        auth: AuthSchema,
        *,
        title: str,
        test_type: str,
        requirement_content: str,
        framework_hint: str = "",
        knowledge_dataset_ids: list[str] | None = None,
    ) -> tuple[list[dict[str, Any]], str]:
        content = requirement_content.strip()
        if len(content) < 20:
            raise CustomException(msg="需求内容过短，请上传文档或补充至少 20 字的需求描述")

        model_cfg = await cls.resolve_model_config(auth)
        provider = AgnoProvider(
            provider=model_cfg.get("provider"),
            model=model_cfg.get("model"),
            api_key=model_cfg.get("api_key"),
            base_url=model_cfg.get("base_url"),
            temperature=0.2,
        )

        rag_hint = ""
        dataset_ids = [str(item).strip() for item in (knowledge_dataset_ids or []) if str(item).strip()]
        mcp_configs: list[dict] = []
        if dataset_ids:
            mcp_configs = AiChatService.append_builtin_knowledge_mcp_config(
                mcp_configs=mcp_configs,
                knowledge_dataset_ids=dataset_ids,
            )
            rag_hint = (
                "\n\n若已接入知识库，请优先检索与需求相关的历史文档、接口说明或测试规范，"
                "再结合检索结果生成用例。"
            )

        system_prompt, prompt_template, is_automation = resolve_prompt_bundle(test_type)
        prompt = prompt_template.format(
            title=title or "需求文档",
            test_type_label=TEST_TYPE_LABELS.get(test_type, test_type),
            framework_hint=framework_hint or TEST_TYPE_LABELS.get(test_type, test_type),
            requirement_content=content[:120000],
        )
        if rag_hint:
            prompt = f"{prompt}{rag_hint}"

        assistant_text = await provider.run_delegate_task(
            query=prompt,
            system_prompt=system_prompt,
            internal_tools=[],
            auth=auth,
            mcp_configs=mcp_configs,
        )
        raw_items = _extract_json_array(assistant_text)
        cases = normalize_generated_cases(raw_items, test_type)
        if not cases:
            hint = "可执行自动化步骤" if is_automation else "有效用例 JSON"
            log.warning("用例生成模型返回无法解析: %s", assistant_text[:500])
            raise CustomException(msg=f"AI 未返回{hint}，请调整需求描述或测试类型后重试")

        model_label = f"{model_cfg.get('provider')}/{model_cfg.get('model')}"
        return cases, model_label
