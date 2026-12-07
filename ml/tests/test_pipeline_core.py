"""Unit tests for L2 normalization, K-Means silhouette search, DBSCAN audit, CosineRetriever, and Prophet metrics."""

from datetime import date

import numpy as np
import pytest

from trendlens_ml.clustering import KMeansClusterer
from trendlens_ml.embeddings import l2_normalize
from trendlens_ml.forecasting import (
    ProphetForecaster,
    TimeSeriesPoint,
    classify_trajectory,
    compute_mape,
    compute_wape,
    evaluate_forecast_error,
)
from trendlens_ml.outliers import DBSCANOutlierDetector
from trendlens_ml.retrieval import CosineRetriever


def test_l2_normalize_1d_and_2d() -> None:
    """L2 normalization produces unit-length vectors and handles zero vectors safely."""
    vec = l2_normalize(np.array([3.0, 4.0], dtype=np.float32))
    assert np.isclose(np.linalg.norm(vec), 1.0)

    zero = l2_normalize(np.array([0.0, 0.0], dtype=np.float32))
    assert np.allclose(zero, np.array([0.0, 0.0], dtype=np.float32))

    mat = l2_normalize(np.array([[3.0, 4.0], [0.0, 5.0]], dtype=np.float32))
    assert np.allclose(np.linalg.norm(mat, axis=1), [1.0, 1.0])


def test_kmeans_silhouette_search_selects_optimal_k() -> None:
    """KMeansClusterer selects k in [4, 10] via cosine silhouette score."""
    rng = np.random.default_rng(42)
    centers = np.eye(5, 16, dtype=np.float32)
    pts = []
    for c in centers:
        for _ in range(8):
            pts.append(c + rng.normal(0.0, 0.03, size=16).astype(np.float32))
    matrix = np.vstack(pts)

    result = KMeansClusterer(k_min=4, k_max=7, random_state=42).fit_predict(matrix)
    assert result.k == 5
    assert result.silhouette is not None and result.silhouette > 0.8
    assert set(result.scores_by_k.keys()) == {4, 5, 6, 7}
    assert len(result.exemplar_indices) == 5


def test_dbscan_outlier_detector_searches_eps_and_marks_noise() -> None:
    """DBSCANOutlierDetector flags distant outliers as -1 without mutating caller arrays."""
    cluster_a = np.tile(np.array([1.0, 0.0, 0.0, 0.0], dtype=np.float32), (5, 1))
    cluster_b = np.tile(np.array([0.0, 1.0, 0.0, 0.0], dtype=np.float32), (5, 1))
    noise = np.array([[0.0, 0.0, 1.0, 0.0]], dtype=np.float32)
    matrix = np.vstack([cluster_a, cluster_b, noise])

    res = DBSCANOutlierDetector().detect(matrix)
    assert res.n_clusters >= 2
    assert res.noise_ratio < 0.60
    assert 10 in res.outlier_indices
    assert res.labels[10] == -1


def test_cosine_retriever_ranks_closest_first() -> None:
    """CosineRetriever returns exact match first with score ~1.0."""
    embeddings = np.array(
        [
            [1.0, 0.0, 0.0],
            [0.0, 1.0, 0.0],
            [0.8, 0.2, 0.0],
        ],
        dtype=np.float32,
    )
    retriever = CosineRetriever(embeddings)
    matches = retriever.search(np.array([1.0, 0.0, 0.0], dtype=np.float32), top_k=2)

    assert len(matches) == 2
    assert matches[0].index == 0
    assert np.isclose(matches[0].score, 1.0)
    assert matches[1].index == 2


def test_cosine_retriever_validates_dimensions() -> None:
    """CosineRetriever raises ValueError on mismatched query dimensions."""
    retriever = CosineRetriever(np.eye(3, dtype=np.float32))
    with pytest.raises(ValueError, match="Query dimension"):
        retriever.search(np.array([1.0, 0.0], dtype=np.float32))


def test_classify_trajectory_and_forecast_metrics() -> None:
    """Trajectory classification uses +/- 5.0 pp threshold and forecast errors compute cleanly."""
    assert classify_trajectory(6.2) == "Emerging"
    assert classify_trajectory(-5.5) == "Declining"
    assert classify_trajectory(4.9) == "Stable"

    metrics = evaluate_forecast_error([10.0, 20.0, 30.0], [12.0, 18.0, 30.0])
    assert np.isclose(metrics.mae, 4.0 / 3.0)
    assert np.isclose(metrics.rmse, np.sqrt(8.0 / 3.0))
    # Plain MAPE over non-zero actuals: mean(2/10, 2/20, 0/30) * 100 = 10.0
    assert metrics.mape is not None and np.isclose(metrics.mape, 10.0)
    # WAPE: (2 + 2 + 0) / (10 + 20 + 30) * 100 = 6.67
    assert metrics.wape is not None and np.isclose(metrics.wape, 400.0 / 60.0)


def test_compute_mape_is_plain_mape_and_null_on_zero_actuals() -> None:
    """compute_mape is plain MAPE (not WAPE) and returns None when undefined."""
    # Plain MAPE differs from WAPE on the same inputs: MAPE 10.0 vs WAPE 6.67.
    assert compute_mape([10.0, 20.0, 30.0], [12.0, 18.0, 30.0]) == pytest.approx(10.0)
    assert compute_wape([10.0, 20.0, 30.0], [12.0, 18.0, 30.0]) == pytest.approx(400.0 / 60.0)
    # Zero-actual months are excluded from plain MAPE, not divided by.
    assert compute_mape([0.0, 10.0], [0.0, 12.0]) == pytest.approx(20.0)
    # All-zero actuals: both metrics are undefined -> None, never a fake number.
    assert compute_mape([0.0, 0.0, 0.0], [1.0, 2.0, 3.0]) is None
    assert compute_wape([0.0, 0.0, 0.0], [1.0, 2.0, 3.0]) is None


def test_prophet_forecaster_runs_with_80_interval_and_zero_clamp() -> None:
    """ProphetForecaster generates non-negative 2026-2028 yearly forecasts and holdout MAPE."""
    history = []
    for i in range(24):
        yr = 2024 + (i // 12)
        mo = (i % 12) + 1
        history.append(TimeSeriesPoint(ds=date(yr, mo, 1), y=12.0 + 0.5 * i))

    summary = ProphetForecaster().forecast_with_evaluation(history, periods=36)
    assert summary.engine in {"Prophet", "Statistical Engine — Prophet Fallback"}
    assert [row.year for row in summary.yearly_forecasts] == [2026, 2027, 2028]
    assert all(row.yhat >= 0.0 and row.lower >= 0.0 and row.upper >= row.yhat for row in summary.yearly_forecasts)
    # Both holdout metrics are reported; neither is faked as 0.0.
    assert summary.holdout_mape is not None and summary.holdout_mape >= 0.0
    assert summary.holdout_wape is not None and summary.holdout_wape >= 0.0
