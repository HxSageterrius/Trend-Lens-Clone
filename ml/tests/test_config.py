"""Tests for trendlens_ml configuration (SRS v1.3)."""

from pathlib import Path

from trendlens_ml.config import MLSettings


def test_ml_settings_defaults() -> None:
    """Verify default ML settings match SRS v1.3 parameters."""
    settings = MLSettings(_env_file=None)
    assert settings.ml_device == "cpu"
    assert settings.clip_model_name == "openai/clip-vit-base-patch32"
    assert settings.embedding_batch_size == 32
    assert settings.datasets_dir == Path("./datasets")
    assert settings.kmeans_k_min == 4
    assert settings.kmeans_k_max == 10
    assert settings.dbscan_min_samples == 3
    assert settings.dbscan_fallback_eps == 0.30
    assert settings.forecast_horizon_months == 36
    assert settings.forecast_years == [2026, 2027, 2028]
    assert settings.holdout_months == 6
    assert settings.trajectory_threshold_pp == 5.0
