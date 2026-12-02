"""API health endpoint tests (/health and /api/v1/health)."""

from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient

from app.main import app


async def test_health_ok_when_db_connected() -> None:
    """Health endpoint returns ok when PostgreSQL is reachable."""
    with patch("app.api.v1.health.check_db_connection", new=AsyncMock(return_value=True)):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/health")
            alias_response = await client.get("/api/v1/health")

    assert response.status_code == 200
    assert alias_response.status_code == 200
    payload = response.json()
    assert payload["status"] == "ok"
    assert payload["database"] == "connected"
    assert payload["mode"] in {"live", "mock"}


async def test_health_degraded_when_db_unavailable() -> None:
    """Health endpoint returns degraded when PostgreSQL is unreachable."""
    with patch("app.api.v1.health.check_db_connection", new=AsyncMock(return_value=False)):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/v1/health")

    assert response.status_code == 200
    payload = response.json()
    assert payload["status"] == "degraded"
    assert payload["database"] == "unavailable"
