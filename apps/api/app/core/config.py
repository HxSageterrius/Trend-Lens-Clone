"""Application configuration loaded from environment variables (SRS v1.3)."""

from functools import lru_cache
from pathlib import Path
from typing import Annotated, Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

REPO_ROOT = Path(__file__).resolve().parents[4]


class Settings(BaseSettings):
    """Typed FastAPI application settings."""

    model_config = SettingsConfigDict(
        env_file=(".env", str(REPO_ROOT / "apps" / "api" / ".env"), str(REPO_ROOT / ".env")),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    app_name: str = "TrendLens 2.0 API"
    app_version: str = "1.3.0"
    app_env: Literal["development", "staging", "production", "test"] = "development"
    log_level: str = "INFO"

    # SRS Section 3.3 & Task 3: 'live' (PostgreSQL + CLIP) or 'mock'
    trendlens_mode: Literal["live", "mock"] = "live"

    database_url: str = Field(
        default="postgresql+asyncpg://postgres:postgres@localhost:5432/trendlens_v2",
        description="Async PostgreSQL connection string.",
    )
    allowed_origins: Annotated[list[str], NoDecode] = Field(
        default_factory=lambda: ["http://localhost:3000", "http://127.0.0.1:3000"]
    )
    # SRS FR-4.2 & NFR-7: 5 MB image upload limit
    max_upload_size_mb: int = Field(default=5, ge=1, le=50)
    datasets_dir: Path = Field(default=REPO_ROOT / "datasets")
    clip_model_name: str = Field(default="openai/clip-vit-base-patch32")
    gemini_api_key: str | None = Field(default=None)
    gemini_model: str = Field(default="gemini-4-hydrogen")

    @field_validator("allowed_origins", mode="before")
    @classmethod
    def parse_allowed_origins(cls, value: str | list[str]) -> list[str]:
        """Support comma-separated origins in .env files."""
        if isinstance(value, str):
            return [origin.strip() for origin in value.split(",") if origin.strip()]
        return value


@lru_cache
def get_settings() -> Settings:
    """Return cached application settings instance."""
    return Settings()
