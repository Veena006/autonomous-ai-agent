"""Factory for selecting an LLM provider."""

from config.settings import get_settings
from llm.base import BaseLLM


def get_llm() -> BaseLLM:
    """Return the configured LLM provider."""

    settings = get_settings()

    if settings.llm_provider == "external":
        from llm.gemini_provider import GeminiProvider
        return GeminiProvider()

    elif settings.llm_provider == "Future":
        raise NotImplementedError(
            "Future LLM integration will be implemented later."
        )

    raise ValueError(
        f"Unsupported LLM provider: {settings.llm_provider}"
    )