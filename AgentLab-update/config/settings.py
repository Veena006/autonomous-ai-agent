"""Central application settings.

All configuration comes from environment variables (or a local .env file).
Nothing secret is ever hardcoded here.
"""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

# Project root = the folder that contains config/. Using an absolute path means
# the .env file is found no matter which directory you run Python from.
PROJECT_ROOT = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=PROJECT_ROOT / ".env",
        env_file_encoding="utf-8",
        extra="ignore",  # unknown variables in .env are ignored, not fatal
    )

    # ---- LLM ----
    llm_provider: Literal["external", "veena"] = "external"
    # SecretStr hides the value in print(), repr() and logs.
    external_llm_api_key: SecretStr = SecretStr("")
    external_llm_model: str = ""
    external_llm_fallback_models: str = "gemini-flash-lite-latest,gemini-3.5-flash"
    external_llm_timeout_seconds: int = Field(default=45, ge=5, le=120)
    external_llm_max_retries: int = Field(default=1, ge=0, le=5)
    external_llm_retry_base_delay: float = Field(default=1.0, ge=0.2, le=10.0)
    veena_model_path: str = ""

    # ---- Agent loop limits ----
    max_repair_attempts: int = Field(default=3, ge=1, le=10)
    max_identical_errors: int = Field(default=2, ge=1, le=5)
    total_time_budget_seconds: int = Field(default=120, ge=10, le=900)

    # ---- Sandbox limits ----
    sandbox_provider: Literal["docker", "e2b"] = "docker"
    e2b_api_key: SecretStr = SecretStr("")
    e2b_template: str = "base"
    e2b_max_concurrent: int = Field(default=2, ge=1, le=20)
    sandbox_image: str = "agent-sandbox:latest"
    sandbox_timeout_seconds: int = Field(default=10, ge=1, le=60)
    sandbox_memory_limit: str = Field(default="256m", pattern=r"^\d+[kmg]$")
    sandbox_cpu_limit: float = Field(default=0.5, gt=0, le=4)
    sandbox_pids_limit: int = Field(default=64, ge=8, le=512)
    sandbox_max_output_bytes: int = Field(default=20000, ge=1000, le=1_000_000)
    sandbox_network_enabled: bool = False  # secure default: no network

    # ---- Database & Storage ----
    database_path: str = "data/agent.db"
    projects_storage_dir: str = "data/projects"
    sandbox_work_dir: str = ""

    # ---- Auth & Security ----
    auth_token_ttl_hours: int = Field(default=168, ge=1, le=720)
    allow_host_project_paths: bool = False
    cors_origins: str = (
        "http://localhost:5173,http://127.0.0.1:5173,"
        "http://localhost:4173,http://127.0.0.1:4173"
    )
    cors_origin_regex: str = ""
    log_level: str = "INFO"

    @field_validator("llm_provider", mode="before")
    @classmethod
    def _normalize_provider(cls, v):
        return v.strip().lower() if isinstance(v, str) else v

    def require_llm_credentials(self) -> None:
        """Call this before using the external LLM; fails with a clear message."""
        if self.llm_provider == "external":
            if not self.external_llm_api_key.get_secret_value():
                raise ValueError("EXTERNAL_LLM_API_KEY is not set. Add it to your .env file.")
            if not self.external_llm_model:
                raise ValueError("EXTERNAL_LLM_MODEL is not set. Add it to your .env file.")

    @property
    def database_file(self) -> Path:
        p = Path(self.database_path)
        return p if p.is_absolute() else PROJECT_ROOT / p

    @property
    def projects_dir(self) -> Path:
        p = Path(self.projects_storage_dir)
        return p if p.is_absolute() else PROJECT_ROOT / p

    @property
    def sandbox_temp_dir(self) -> Path | None:
        raw = self.sandbox_work_dir.strip()
        if not raw:
            return None
        p = Path(raw)
        return p if p.is_absolute() else PROJECT_ROOT / p


@lru_cache
def get_settings() -> Settings:
    """Create settings once and reuse them everywhere."""
    return Settings()