"""Unit tests for CosineRetriever, L2 normalization, and forecast metrics."""

import numpy as np
import pytest

from trendlens_ml.embeddings import l2_normalize
from trendlens_ml.forecasting import evaluate_forecast_error
from trendlens_ml.retrieval import CosineRetriever


def test_l2_normalize_1d_and_2d() -> None:
    """L2 normalization produces unit-length vectors and handles zero vectors safely."""
    vec = l2_normalize(np.array([3.0, 4.0], dtype=np.float32))
    assert np.isclose(np.linalg.norm(vec), 1.0)

    zero = l2_normalize(np.array([0.0, 0.0], dtype=np.float32))
    assert np.allclose(zero, np.array([0.0, 0.0], dtype=np.float32))

    mat = l2_normalize(np.array([[3.0, 4.0], [0.0, 5.0]], dtype=np.float32))
    assert np.allclose(np.linalg.norm(mat, axis=1), [1.0, 1.0])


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


def test_evaluate_forecast_error() -> None:
    """MAE and RMSE are computed accurately for holdout sequences."""
    metrics = evaluate_forecast_error([10.0, 20.0, 30.0], [12.0, 18.0, 30.0])
    assert np.isclose(metrics.mae, 4.0 / 3.0)
    assert np.isclose(metrics.rmse, np.sqrt(8.0 / 3.0))
