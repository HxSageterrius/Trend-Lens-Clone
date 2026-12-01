"""Cross-service end-to-end contract and pipeline tests for TrendLens 2.0."""

from pathlib import Path
import sys

from httpx import ASGITransport, AsyncClient
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.domains.registry import get_domain_registry  # noqa: E402
from app.main import app  # noqa: E402
from trendlens_ml.forecasting import evaluate_forecast_error  # noqa: E402
from trendlens_ml.retrieval import CosineRetriever  # noqa: E402


async def test_openapi_schema_exposes_all_v1_endpoints() -> None:
    """Verify FastAPI OpenAPI schema publishes all required Phase 4 endpoints."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/v1/openapi.json")

    assert response.status_code == 200
    paths = response.json()["paths"]
    expected_paths = {
        "/api/v1/health",
        "/api/v1/domains",
        "/api/v1/{domain}/search",
        "/api/v1/{domain}/clusters",
        "/api/v1/{domain}/outliers",
        "/api/v1/{domain}/forecasts/{cluster_id}",
    }
    assert expected_paths.issubset(set(paths.keys()))


def test_dual_domain_adapter_to_ml_pipeline_roundtrip() -> None:
    """Verify domain adapters, CosineRetriever, and forecast metrics compose cleanly."""
    registry = get_domain_registry()
    fashion_attrs = registry.get("fashion").normalize_attributes(
        {"category": "Coats", "season": "Fall", "color": "Camel"}
    )
    auto_attrs = registry.get("automobiles").normalize_attributes(
        {"body_style": "Sedan", "make": "BMW", "model_year": "2025"}
    )
    assert fashion_attrs["category"] == "coats"
    assert auto_attrs["model_year"] == 2025

    embeddings = np.array([[1.0, 0.0, 0.0], [0.0, 1.0, 0.0]], dtype=np.float32)
    retriever = CosineRetriever(embeddings)
    matches = retriever.search(np.array([0.95, 0.05, 0.0], dtype=np.float32), top_k=1)
    assert matches[0].index == 0

    metrics = evaluate_forecast_error([20.0, 26.0, 31.0], [20.5, 25.5, 31.0])
    assert metrics.mae < 1.0
    assert metrics.rmse < 1.0
