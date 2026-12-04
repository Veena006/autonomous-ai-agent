"""Google Gemini LLM provider."""

from google import genai

from config.settings import get_settings
from llm.base import BaseLLM


class GeminiProvider(BaseLLM):
    """Generates responses using Google Gemini."""

    def __init__(self):
        settings = get_settings()
        settings.require_llm_credentials()

        self.client = genai.Client(
            api_key=settings.external_llm_api_key.get_secret_value()
        )

        self.model = settings.external_llm_model

    def generate(self, prompt: str) -> str:
        """Generate text using Gemini Interactions API."""

        interaction = self.client.interactions.create(
            model=self.model,
            input=prompt,
        )

        if not interaction.output_text:
            raise RuntimeError("Gemini returned an empty response.")

        return interaction.output_text.strip()