"""Typed configuration for TrendLens 2.0 ML pipelines (SRS v1.3)."""

from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class MLSettings(BaseSettings):
    """Configuration for CLIP/ResNet embeddings, K-Means, DBSCAN, and Prophet."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ml_device: Literal["auto", "cpu", "cuda"] = Field(default="cpu")
    clip_model_name: str = Field(default="openai/clip-vit-base-patch32")
    embedding_batch_size: int = Field(default=32, ge=1, le=512)
    datasets_dir: Path = Field(default=Path("./datasets"))

    # SRS Section 4.3 & 5.6 clustering parameters (configuration, not code branches)
    kmeans_k_min: int = Field(default=4, ge=2)
    kmeans_k_max: int = Field(default=10, ge=2)
    dbscan_eps_grid: list[float] = Field(
        default_factory=lambda: [0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.50]
    )
    dbscan_min_samples: int = Field(default=3, ge=1)
    dbscan_fallback_eps: float = Field(default=0.30, gt=0.0)
    dbscan_max_noise_ratio: float = Field(default=0.60, gt=0.0, le=1.0)

    # SRS Section 4.5 forecasting parameters
    forecast_horizon_months: int = Field(default=36, ge=12)
    forecast_years: list[int] = Field(default_factory=lambda: [2026, 2027, 2028])
    holdout_months: int = Field(default=6, ge=2)
    trajectory_threshold_pp: float = Field(default=5.0, gt=0.0)
