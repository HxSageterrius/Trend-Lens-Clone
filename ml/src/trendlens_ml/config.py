"""Typed configuration for TrendLens 2.0 ML pipelines."""

from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict


class MLSettings(BaseSettings):
    """Configuration for visual embeddings, clustering, retrieval, and forecasting."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    ml_device: Literal["auto", "cpu", "cuda"] = Field(default="auto")
    clip_model_name: str = Field(default="ViT-B-32")
    clip_pretrained: str = Field(default="laion2b_s34b_b79k")
    embedding_batch_size: int = Field(default=32, ge=1, le=512)
    datasets_dir: Path = Field(default=Path("./datasets"))
