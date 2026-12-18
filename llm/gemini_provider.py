"""Google Gemini LLM provider with retries, backoff, timeouts, and fallback models."""

from __future__ import annotations

import logging
import random
import time

from google import genai
from google.genai import errors as genai_errors
from google.genai import types as genai_types
import httpx

from config.settings import get_settings
from llm.base import BaseLLM

logger = logging.getLogger(__name__)

TRANSIENT_HTTP_CODES = {429, 500, 502, 503, 504}


class LLMServiceError(RuntimeError):
    """User-safe LLM failure with an HTTP status code."""

    def __init__(self, message: str, status_code: int = 502):
        super().__init__(message)
        self.status_code = status_code


class GeminiProvider(BaseLLM):
    """Generates responses using Google Gemini with resilient error handling."""

    def __init__(self):
        settings = get_settings()
        settings.require_llm_credentials()

        self.timeout_seconds = settings.external_llm_timeout_seconds
        self.max_retries = settings.external_llm_max_retries
        self.base_delay = settings.external_llm_retry_base_delay

        self.client = genai.Client(
            api_key=settings.external_llm_api_key.get_secret_value(),
            http_options=genai_types.HttpOptions(
                timeout=self.timeout_seconds * 1000,
            ),
        )

        primary = settings.external_llm_model.strip()
        fallbacks = [
            m.strip()
            for m in settings.external_llm_fallback_models.split(",")
            if m.strip() and m.strip() != primary
        ]
        self.models = [primary, *fallbacks]

    def _call_model(self, model_name: str, prompt: str) -> str:
        if hasattr(self.client, "interactions"):
            interaction = self.client.interactions.create(
                model=model_name,
                input=prompt,
            )
            text = interaction.output_text
        else:
            response = self.client.models.generate_content(
                model=model_name,
                contents=prompt,
            )
            text = response.text

        if not text or not text.strip():
            raise LLMServiceError("Gemini returned an empty response.", status_code=502)

        return text.strip()

    @staticmethod
    def _friendly_error(exc: Exception) -> LLMServiceError:
        if isinstance(exc, LLMServiceError):
            return exc
        if isinstance(exc, genai_errors.APIError):
            code = getattr(exc, "code", None) or 502
            if code in (401, 403):
                return LLMServiceError(
                    "Gemini API authentication failed. Please verify the configured backend API key.",
                    status_code=502,
                )
            if code == 429:
                return LLMServiceError(
                    "Gemini API rate limit reached (429). Please wait a moment and try again.",
                    status_code=429,
                )
            if code == 503:
                return LLMServiceError(
                    "Gemini AI service is temporarily overloaded (503 UNAVAILABLE). Please try again shortly.",
                    status_code=503,
                )
            if code in (500, 502, 504):
                return LLMServiceError(
                    f"Gemini AI service encountered a temporary server error ({code}). Please try again.",
                    status_code=503,
                )
            if code == 404:
                return LLMServiceError(
                    "Configured Gemini model is unavailable. Please verify EXTERNAL_LLM_MODEL.",
                    status_code=502,
                )
            return LLMServiceError(
                f"Gemini API request failed with status {code}.",
                status_code=502,
            )
        if isinstance(exc, (httpx.TimeoutException, TimeoutError)):
            return LLMServiceError(
                "Timed out waiting for Gemini AI response. Please try again.",
                status_code=504,
            )
        return LLMServiceError(
            "Unable to reach Gemini AI service due to a temporary network error.",
            status_code=503,
        )

    def generate(self, prompt: str) -> str:
        """Generate text with exponential backoff retries and verified fallback models."""

        last_error: Exception | None = None
        deadline = time.monotonic() + max(self.timeout_seconds * 2, 75)

        for model_index, model_name in enumerate(self.models):
            model_retries = self.max_retries if model_index == 0 else min(1, self.max_retries)
            for attempt in range(model_retries + 1):
                try:
                    return self._call_model(model_name, prompt)
                except genai_errors.APIError as exc:
                    last_error = exc
                    code = getattr(exc, "code", None)
                    logger.warning(
                        "Gemini API error on model=%s attempt=%d/%d status=%s",
                        model_name,
                        attempt + 1,
                        model_retries + 1,
                        code,
                    )
                    if code in (401, 403):
                        raise self._friendly_error(exc) from exc
                    if (
                        code in TRANSIENT_HTTP_CODES
                        and attempt < model_retries
                        and time.monotonic() < deadline
                    ):
                        delay = self.base_delay * (2 ** attempt) + random.uniform(0.0, 0.4)
                        time.sleep(delay)
                        continue
                    break
                except (httpx.TimeoutException, httpx.NetworkError, TimeoutError, ConnectionError) as exc:
                    last_error = exc
                    logger.warning(
                        "Gemini network/timeout on model=%s attempt=%d/%d (%s)",
                        model_name,
                        attempt + 1,
                        model_retries + 1,
                        type(exc).__name__,
                    )
                    if attempt < model_retries and time.monotonic() < deadline:
                        delay = self.base_delay * (2 ** attempt) + random.uniform(0.0, 0.4)
                        time.sleep(delay)
                        continue
                    break
                except LLMServiceError as exc:
                    last_error = exc
                    break

            if time.monotonic() >= deadline:
                break

            if model_index + 1 < len(self.models):
                logger.info(
                    "Falling back from Gemini model=%s to fallback model=%s",
                    model_name,
                    self.models[model_index + 1],
                )

        assert last_error is not None
        raise self._friendly_error(last_error) from last_error
