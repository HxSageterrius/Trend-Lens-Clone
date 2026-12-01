"""Tests for trendlens_ml configuration."""

from pathlib import Path

from trendlens_ml.config import MLSettings


def test_ml_settings_defaults() -> None:
    """Verify default ML settings load cleanly without external files."""
    settings = MLSettings(_env_file=None)
    assert settings.ml_device == "auto"
    assert settings.clip_model_name == "ViT-B-32"
    assert settings.embedding_batch_size == 32
    assert settings.datasets_dir == Path("./datasets")
