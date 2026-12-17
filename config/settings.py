"""Central application settings.

All configuration comes from environment variables (or a local .env file).
Nothing secret is ever hardcoded here.
"""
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
    veena_model_path: str = ""

    # ---- Agent loop limits ----
    max_repair_attempts: int = Field(default=3, ge=1, le=10)
    max_identical_errors: int = Field(default=2, ge=1, le=5)
    total_time_budget_seconds: int = Field(default=120, ge=10, le=900)

    # ---- Sandbox limits ----
    sandbox_image: str = "agent-sandbox:latest"
    sandbox_timeout_seconds: int = Field(default=10, ge=1, le=60)
    sandbox_memory_limit: str = Field(default="256m", pattern=r"^\d+[kmg]$")
    sandbox_cpu_limit: float = Field(default=0.5, gt=0, le=4)
    sandbox_pids_limit: int = Field(default=64, ge=8, le=512)
    sandbox_max_output_bytes: int = Field(default=20000, ge=1000, le=1_000_000)
    sandbox_network_enabled: bool = False  # secure default: no network

    # ---- Database ----
    database_path: str = "data/agent.db"

    # ---- Uploaded projects ----
    workspace_dir: str = "data/projects"
    upload_max_archive_mb: int = Field(default=50, ge=1, le=500)
    upload_max_extracted_mb: int = Field(default=200, ge=1, le=2000)
    upload_max_file_mb: int = Field(default=5, ge=1, le=200)
    upload_max_entries: int = Field(default=5000, ge=1, le=50_000)
    upload_max_depth: int = Field(default=20, ge=1, le=64)
    upload_max_ratio: int = Field(default=100, ge=2, le=1000)

    # ---- Accounts ----
    session_days: int = Field(default=7, ge=1, le=90)

    # ---- API ----
    # Comma-separated browser origins allowed to call the API (the web frontend).
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"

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
    def workspace_path(self) -> Path:
        return Path(self.workspace_dir)

    @property
    def cors_origin_list(self) -> list[str]:
        return [o.strip() for o in self.cors_origins.split(",") if o.strip()]

    @property
    def database_file(self) -> Path:
        p = Path(self.database_path)
        return p if p.is_absolute() else PROJECT_ROOT / p


@lru_cache
def get_settings() -> Settings:
    """Create settings once and reuse them everywhere."""
    return Settings()