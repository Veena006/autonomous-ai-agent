"""Base interface for all LLM providers."""

from abc import ABC, abstractmethod


class BaseLLM(ABC):
    """Common interface for external and local LLM providers."""

    @abstractmethod
    def generate(self, prompt: str) -> str:
        """
        Generate a response from the language model.

        Args:
            prompt: Instructions or input for the model.

        Returns:
            Generated text response.
        """
        pass