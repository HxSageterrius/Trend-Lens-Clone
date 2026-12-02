"""Cross-service end-to-end contract and pipeline tests for TrendLens 2.0 (SRS v1.3)."""

from datetime import date
from pathlib import Path
import sys

from httpx import ASGITransport, AsyncClient
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "apps" / "api"))

from app.domains.registry import get_domain_registry  # noqa: E402
from app.main import app  # noqa: E402
from trendlens_ml.clustering import KMeansClusterer  # noqa: E402
from trendlens_ml.forecasting import TimeSeriesPoint, classify_trajectory, evaluate_forecast_error  # noqa: E402
from trendlens_ml.outliers import DBSCANOutlierDetector  # noqa: E402
from trendlens_ml.retrieval import CosineRetriever  # noqa: E402


async def test_openapi_schema_exposes_all_srs_endpoints() -> None:
    """Verify FastAPI OpenAPI schema publishes all SRS Section 3.3 root and /api/v1 endpoints."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/openapi.json")

    assert response.status_code == 200
    paths = set(response.json()["paths"].keys())
    expected_paths = {
        "/health",
        "/domains",
        "/trends",
        "/forecast",
        "/similarity",
        "/images/{image_id}",
        "/catalog",
        "/assistant",
        "/api/v1/health",
        "/api/v1/domains",
        "/api/v1/trends",
        "/api/v1/forecast",
        "/api/v1/similarity",
        "/api/v1/images/{image_id}",
        "/api/v1/catalog",
        "/api/v1/assistant",
    }
    assert expected_paths.issubset(paths)


def test_dual_domain_adapter_to_ml_pipeline_roundtrip() -> None:
    """Verify SRS domains, KMeans+DBSCAN composition, CosineRetriever, and metrics."""
    registry = get_domain_registry()
    fashion_attrs = registry.get("fashion").normalize_attributes(
        {"category": "Coats", "season": "Fall", "color": "Camel"}
    )
    car_attrs = registry.get("cars").normalize_attributes(
        {"body_type": "Sedan", "make": "BMW", "model": "328i", "model_year": "2012"}
    )
    assert fashion_attrs["category"] == "coats"
    assert car_attrs["model_year"] == 2012

    rng = np.random.default_rng(42)
    base = np.eye(4, 16, dtype=np.float32)
    pts = np.vstack([b + rng.normal(0.0, 0.02, (5, 16)).astype(np.float32) for b in base])

    km = KMeansClusterer(k_min=4, k_max=6).fit_predict(pts)
    db = DBSCANOutlierDetector().detect(pts)
    assert km.k == 4
    assert len(db.labels) == len(pts)

    retriever = CosineRetriever(pts)
    matches = retriever.search(pts[0], top_k=1)
    assert matches[0].index == 0

    metrics = evaluate_forecast_error([20.0, 26.0, 31.0], [20.5, 25.5, 31.0])
    assert metrics.mae < 1.0
    assert classify_trajectory(6.0) == "Emerging"
