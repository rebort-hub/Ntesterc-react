# -*- coding: utf-8 -*-
# @author: ntesterc

from typing import Any

from agno.models.openai import OpenAIChat
from agno.models.openai.like import OpenAILike
from agno.models.siliconflow import Siliconflow

# ollama 依赖可选，仅在 provider=ollama 时按需导入
_PROVIDER_MODEL_MAP: dict[str, type[Any]] = {
    "openai": OpenAIChat,
    "deepseek": OpenAILike,
    "doubao": OpenAILike,
    "modelscope": OpenAILike,
    "alibaba-cn": OpenAILike,
    "xiaomi": OpenAILike,
    "opencode": OpenAILike,
    "minimax-cn": OpenAILike,
    "moonshot": OpenAILike,
    "bailing": OpenAILike,
    "zhipuai": OpenAILike,
    "siliconflow": Siliconflow,
    "openai_compatible": OpenAILike,
}


def _resolve_model_class(provider_key: str) -> type[Any]:
    if provider_key == "ollama":
        try:
            from agno.models.ollama import Ollama
        except ImportError as exc:
            raise ImportError(
                "`ollama` 未安装，请执行 `uv add ollama` 或在 UI 中改用其他模型服务商"
            ) from exc
        return Ollama

    model_class = _PROVIDER_MODEL_MAP.get(provider_key)
    if model_class is None:
        supported = ", ".join(sorted({* _PROVIDER_MODEL_MAP.keys(), "ollama"}))
        raise ValueError(f"Unsupported AI provider: {provider_key}. Supported providers: {supported}")
    return model_class


def create_model(
        provider: str | None = None,
        model: str | None = None,
        api_key: str | None = None,
        base_url: str | None = None,
        temperature: float | None = None,
) -> Any:
    if not provider:
        raise ValueError("AI provider is required")
    provider_key = provider.strip().lower()
    model_class = _resolve_model_class(provider_key)

    return model_class(
        api_key=api_key,
        id=model,
        base_url=base_url,
        temperature=temperature,
    )
