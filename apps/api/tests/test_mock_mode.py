"""Mock-mode tests (SRS Section 3.3, TRENDLENS_MODE=mock).

Mock mode serves the committed pipeline outputs under datasets/processed
with no PostgreSQL. These tests run against the real committed files in
this repo and never touch the database.
"""

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import get_settings
from app.main import app


@pytest.fixture()
def mock_mode(monkeypatch):
    """Enable TRENDLENS_MODE=mock for one test, then restore live mode."""
    monkeypatch.setenv("TRENDLENS_MODE", "mock")
    get_settings.cache_clear()
    yield
    monkeypatch.delenv("TRENDLENS_MODE", raising=False)
    get_settings.cache_clear()


async def test_health_reports_mock_mode(mock_mode) -> None:
    """GET /health reports mode mock without probing PostgreSQL."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/health")
    assert response.status_code == 200
    payload = response.json()
    assert payload["mode"] == "mock"
    assert payload["status"] == "ok"
    assert payload["database"] == "unavailable"


async def test_trends_mock_serves_pipeline_summary(mock_mode) -> None:
    """GET /trends in mock mode serves clusters from the pipeline summary."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/trends?domain=fashion")
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "mock"
    assert data["total_images"] == 79
    assert data["dbscan_noise_count"] == 38
    assert len(data["clusters"]) == 10
    assert data["clusters"][0]["name"] == "Style 1 (Cottagecore)"
    assert data["clusters"][0]["trajectory"] == "Declining"
    assert "Mock mode" in data["provenance_note"]


async def test_catalog_mock_serves_manifest(mock_mode) -> None:
    """GET /catalog in mock mode serves items from the processed manifest."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/catalog?domain=fashion&limit=5")
    assert response.status_code == 200
    data = response.json()
    assert data["mode"] == "mock"
    assert data["total"] == 79
    assert len(data["items"]) == 5
    assert data["items"][0]["item_id"] == "DF2_0001"
    assert data["items"][0]["image_url"] == "/images/1"
    assert data["items"][0]["cluster_id"] is None  # assignments need the DB


async def test_catalog_mock_cluster_filter_matches_nothing(mock_mode) -> None:
    """A cluster_id filter honestly matches nothing in mock mode (no assignments)."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/catalog?domain=fashion&cluster_id=0")
    assert response.status_code == 200
    assert response.json()["total"] == 0


async def test_images_mock_serves_file_by_id(mock_mode) -> None:
    """GET /images/{id} in mock mode serves the manifest file for that ID."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        ok = await client.get("/images/1")
        missing = await client.get("/images/9999")
    assert ok.status_code == 200
    assert ok.headers["content-type"].startswith("image/")
    assert missing.status_code == 404


async def test_forecast_mock_returns_503(mock_mode) -> None:
    """GET /forecast is not available in mock mode (monthly history needs the DB)."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/forecast?domain=fashion&cluster_id=0")
    assert response.status_code == 503
    assert "not available in mock mode" in response.json()["detail"]


async def test_similarity_mock_returns_503(mock_mode) -> None:
    """POST /similarity is not available in mock mode (needs live CLIP + DB)."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post(
            "/similarity?domain=fashion",
            files={"file": ("test.png", b"\x89PNG\r\n\x1a\n", "image/png")},
        )
    assert response.status_code == 503
    assert "not available in mock mode" in response.json()["detail"]


async def test_assistant_mock_returns_503(mock_mode) -> None:
    """POST /assistant is not available in mock mode (grounded in live data)."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.post(
            "/assistant", json={"domain": "fashion", "question": "What is trending?"}
        )
    assert response.status_code == 503
    assert "not available in mock mode" in response.json()["detail"]
