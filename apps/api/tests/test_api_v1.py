"""Integration tests for API v1 domains, search, clusters, outliers, and forecasts."""

from datetime import date
from unittest.mock import AsyncMock, patch

from httpx import ASGITransport, AsyncClient
import numpy as np

from app.db.models import TrendForecast, VisualCluster, VisualItem
from app.db.session import get_db_session
from app.main import app


async def _override_empty_session():
    session = AsyncMock()
    session.execute = AsyncMock(side_effect=OSError("DB offline in unit test"))
    yield session


async def test_list_domains_returns_fashion_and_automobiles() -> None:
    """GET /api/v1/domains returns both registered domains and filter specs."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/api/v1/domains")

    assert response.status_code == 200
    payload = response.json()
    ids = [d["domain_id"] for d in payload["domains"]]
    assert ids == ["automobiles", "fashion"]


async def test_unknown_domain_returns_404() -> None:
    """Requests targeting an unregistered domain return 404."""
    app.dependency_overrides[get_db_session] = _override_empty_session
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/api/v1/electronics/clusters")
        assert response.status_code == 404
    finally:
        app.dependency_overrides.clear()


async def test_clusters_endpoint_returns_domain_clusters() -> None:
    """GET /api/v1/{domain}/clusters returns serialized clusters."""
    fake_cluster = VisualCluster(
        id=1, domain="fashion", cluster_index=0, label="Minimalist Outerwear", item_count=42
    )
    app.dependency_overrides[get_db_session] = _override_empty_session
    try:
        with patch(
            "app.api.v1.trends.list_domain_clusters",
            new=AsyncMock(return_value=[fake_cluster]),
        ):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/api/v1/fashion/clusters")

        assert response.status_code == 200
        data = response.json()
        assert data["domain"] == "fashion"
        assert data["clusters"][0]["label"] == "Minimalist Outerwear"
    finally:
        app.dependency_overrides.clear()


async def test_outliers_endpoint_returns_flagged_items() -> None:
    """GET /api/v1/{domain}/outliers returns DBSCAN-flagged items."""
    fake_item = VisualItem(
        id=10,
        domain="automobiles",
        external_id="auto-99",
        title="Cyber Coupe Concept",
        image_path="automobiles/cyber_coupe.jpg",
        observed_date=date(2026, 1, 15),
        cluster_id=None,
        is_outlier=True,
        attributes={"body_style": "coupe"},
    )
    app.dependency_overrides[get_db_session] = _override_empty_session
    try:
        with patch(
            "app.api.v1.trends.list_domain_outliers",
            new=AsyncMock(return_value=[fake_item]),
        ):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/api/v1/automobiles/outliers")

        assert response.status_code == 200
        data = response.json()
        assert data["domain"] == "automobiles"
        assert data["outliers"][0]["is_outlier"] is True
    finally:
        app.dependency_overrides.clear()


async def test_forecasts_endpoint_returns_prophet_points() -> None:
    """GET /api/v1/{domain}/forecasts/{cluster_id} returns forecast points."""
    fake_point = TrendForecast(
        id=1,
        domain="fashion",
        cluster_id=1,
        ds=date(2026, 2, 1),
        actual_y=None,
        yhat=25.5,
        yhat_lower=20.0,
        yhat_upper=31.0,
        is_forecast=True,
    )
    app.dependency_overrides[get_db_session] = _override_empty_session
    try:
        with patch(
            "app.api.v1.trends.get_cluster_forecasts",
            new=AsyncMock(return_value=[fake_point]),
        ):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.get("/api/v1/fashion/forecasts/1")

        assert response.status_code == 200
        data = response.json()
        assert data["cluster_id"] == 1
        assert data["points"][0]["is_forecast"] is True
    finally:
        app.dependency_overrides.clear()


async def test_search_rejects_invalid_mime_type() -> None:
    """POST /api/v1/{domain}/search rejects non-image uploads with 400."""
    app.dependency_overrides[get_db_session] = _override_empty_session
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.post(
                "/api/v1/fashion/search",
                files={"file": ("notes.txt", b"hello", "text/plain")},
            )
        assert response.status_code == 400
    finally:
        app.dependency_overrides.clear()


async def test_search_ranks_candidates_with_cosine_similarity() -> None:
    """POST /api/v1/{domain}/search ranks domain candidates using Cosine similarity."""
    item_a = VisualItem(
        id=1,
        domain="fashion",
        external_id="f-1",
        title="Wool Trench",
        image_path="fashion/f1.jpg",
        is_outlier=False,
        attributes={},
    )
    item_b = VisualItem(
        id=2,
        domain="fashion",
        external_id="f-2",
        title="Denim Jacket",
        image_path="fashion/f2.jpg",
        is_outlier=False,
        attributes={},
    )
    embeddings = np.array([[1.0, 0.0], [0.0, 1.0]], dtype=np.float32)

    app.dependency_overrides[get_db_session] = _override_empty_session
    try:
        with (
            patch(
                "app.api.v1.trends.load_domain_candidates",
                new=AsyncMock(return_value=([item_a, item_b], embeddings)),
            ),
            patch(
                "app.api.v1.trends.extract_query_embedding_from_bytes",
                return_value=np.array([0.99, 0.01], dtype=np.float32),
            ),
        ):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://test"
            ) as client:
                response = await client.post(
                    "/api/v1/fashion/search?top_k=1",
                    files={"file": ("query.png", b"\x89PNG\r\n\x1a\n", "image/png")},
                )

        assert response.status_code == 200
        data = response.json()
        assert len(data["matches"]) == 1
        assert data["matches"][0]["item"]["external_id"] == "f-1"
    finally:
        app.dependency_overrides.clear()


async def test_items_endpoint_filters_by_query_and_attribute() -> None:
    """GET /api/v1/{domain}/items returns seeded items and supports filtering."""
    app.dependency_overrides[get_db_session] = _override_empty_session
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get("/api/v1/fashion/items?attr_key=category&attr_val=outerwear")
        assert res.status_code == 200
        data = res.json()
        assert len(data["items"]) >= 1
        assert all(item["attributes"]["category"] == "outerwear" for item in data["items"])
    finally:
        app.dependency_overrides.clear()


async def test_search_url_rejects_invalid_scheme() -> None:
    """POST /api/v1/{domain}/search-url rejects non-HTTP schemes."""
    app.dependency_overrides[get_db_session] = _override_empty_session
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.post(
                "/api/v1/fashion/search-url",
                json={"image_url": "file:///etc/passwd", "top_k": 3},
            )
        assert res.status_code == 400
    finally:
        app.dependency_overrides.clear()
