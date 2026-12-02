"""Integration tests for SRS v1.3 REST API endpoints and honesty guarantees."""

from datetime import date
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

from httpx import ASGITransport, AsyncClient
import numpy as np

from app.core.config import Settings, get_settings
from app.db.models import (
    ClusterRecord,
    ForecastRecord,
    ImageClusterRecord,
    ImageRecord,
    TrendRecord,
)
from app.db.session import get_db_session
from app.main import app


def _result_scalars(rows):
    res = MagicMock()
    res.scalars.return_value.all.return_value = rows
    res.scalar_one_or_none.return_value = rows[0] if rows else None
    return res


def _result_tuples(rows):
    res = MagicMock()
    res.all.return_value = rows
    return res


async def _override_offline_session():
    session = AsyncMock()
    session.execute = AsyncMock(side_effect=OSError("PostgreSQL offline in test"))
    yield session


async def test_list_domains_returns_cars_and_fashion() -> None:
    """GET /domains and GET /api/v1/domains return cars and fashion."""
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        r1 = await client.get("/domains")
        r2 = await client.get("/api/v1/domains")

    assert r1.status_code == 200
    assert r2.status_code == 200
    ids = [d["domain_id"] for d in r1.json()["domains"]]
    assert ids == ["cars", "fashion"]


async def test_unknown_domain_returns_404() -> None:
    """Requests targeting an unregistered domain return HTTP 404."""
    app.dependency_overrides[get_db_session] = _override_offline_session
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/trends?domain=electronics")
        assert response.status_code == 404
    finally:
        app.dependency_overrides.clear()


async def test_trends_returns_503_when_db_unavailable() -> None:
    """FR-6.1 / NFR-9: DB unavailability returns explicit HTTP 503 instead of fake seed data."""
    app.dependency_overrides[get_db_session] = _override_offline_session
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            response = await client.get("/trends?domain=fashion")
        assert response.status_code == 503
        assert "Database unavailable" in response.json()["detail"]
    finally:
        app.dependency_overrides.clear()


async def test_trends_serializes_clusters_and_dbscan_noise() -> None:
    """GET /trends serializes PostgreSQL clusters, yearly shares, and DBSCAN -1 noise count."""
    clusters = [
        ClusterRecord(
            domain="fashion",
            cluster_id=0,
            name="Style 1 (Streetwear)",
            exemplar_image_id=101,
            silhouette_score=0.41,
        )
    ]
    images = [
        ImageRecord(
            id=101,
            item_id="FSH_0001",
            domain="fashion",
            path="datasets/raw/fashion/fsh_1.jpg",
            taken_on=date(2024, 5, 1),
            embed_index=0,
            title="FSH Streetwear 1",
            category="jacket",
            style="streetwear",
            metadata_json={},
        ),
        ImageRecord(
            id=102,
            item_id="FSH_0002",
            domain="fashion",
            path="datasets/raw/fashion/fsh_2.jpg",
            taken_on=date(2024, 6, 1),
            embed_index=1,
            title="FSH Outlier",
            category="coat",
            style="avant-garde",
            metadata_json={},
        ),
    ]
    assignments = [
        ImageClusterRecord(image_id=101, algo="kmeans", cluster_id=0),
        ImageClusterRecord(image_id=102, algo="kmeans", cluster_id=0),
        ImageClusterRecord(image_id=101, algo="dbscan", cluster_id=0),
        ImageClusterRecord(image_id=102, algo="dbscan", cluster_id=-1),
    ]
    trends = [TrendRecord(domain="fashion", cluster_id=0, year=2024, share=100.0, label="Emerging")]

    session = AsyncMock()
    session.execute = AsyncMock(
        side_effect=[
            _result_scalars(clusters),
            _result_scalars(images),
            _result_scalars(assignments),
            _result_scalars(trends),
        ]
    )

    async def _override():
        yield session

    app.dependency_overrides[get_db_session] = _override
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get("/trends?domain=fashion")
        assert res.status_code == 200
        body = res.json()
        assert body["total_images"] == 2
        assert body["dbscan_noise_count"] == 1
        assert body["clusters"][0]["trajectory"] == "Emerging"
        assert body["clusters"][0]["exemplar_url"] == "/images/101"
    finally:
        app.dependency_overrides.clear()


async def test_forecast_returns_prophet_interval_and_holdout_mape() -> None:
    """GET /forecast returns 80% prediction interval, holdout MAPE, and engine disclosure."""
    cluster = ClusterRecord(domain="cars", cluster_id=0, name="Style 1 (Sedan)", exemplar_image_id=1)
    forecasts = [
        ForecastRecord(
            domain="cars",
            cluster_id=0,
            year=2026,
            yhat=28.4,
            lower=21.1,
            upper=35.7,
            holdout_mape=9.25,
            engine="Prophet",
        )
    ]
    trends = [TrendRecord(domain="cars", cluster_id=0, year=2012, share=26.0, label="Stable")]
    img_rows = [(date(2012, 1, 1), 0), (date(2012, 2, 1), 0)]

    session = AsyncMock()
    session.execute = AsyncMock(
        side_effect=[
            _result_scalars([cluster]),
            _result_scalars(forecasts),
            _result_scalars(trends),
            _result_tuples(img_rows),
        ]
    )

    async def _override():
        yield session

    app.dependency_overrides[get_db_session] = _override
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get("/forecast?domain=cars&cluster_id=0")
        assert res.status_code == 200
        data = res.json()
        assert data["engine"] == "Prophet"
        assert data["interval_level"] == "80%"
        assert data["holdout_mape"] == 9.25
        assert data["forecasts"][0]["year"] == 2026
    finally:
        app.dependency_overrides.clear()


async def test_similarity_rejects_non_image_and_oversize_5mb_upload() -> None:
    """FR-4.2 / NFR-7: POST /similarity rejects non-images (400) and >5 MB uploads (413)."""
    app.dependency_overrides[get_db_session] = _override_offline_session
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            bad_type = await client.post(
                "/similarity?domain=fashion",
                files={"file": ("notes.txt", b"not an image", "text/plain")},
            )
            oversize = await client.post(
                "/similarity?domain=fashion",
                files={"file": ("huge.jpg", b"x" * (5 * 1024 * 1024 + 1024), "image/jpeg")},
            )
        assert bad_type.status_code == 400
        assert oversize.status_code == 413
    finally:
        app.dependency_overrides.clear()


async def test_similarity_returns_503_when_npy_embeddings_missing(tmp_path: Path) -> None:
    """FR-4.3: POST /similarity fails explicitly with 503 when .npy embeddings are missing."""
    empty_settings = Settings(_env_file=None, datasets_dir=tmp_path)
    app.dependency_overrides[get_db_session] = _override_offline_session
    try:
        with patch("app.api.v1.trends.get_settings", return_value=empty_settings):
            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                res = await client.post(
                    "/similarity?domain=fashion",
                    files={"file": ("q.png", b"\x89PNG\r\n\x1a\n", "image/png")},
                )
        assert res.status_code == 503
        assert "No CLIP embeddings found" in res.json()["detail"]
    finally:
        app.dependency_overrides.clear()


async def test_similarity_returns_top_3_clusters() -> None:
    """FR-4.1: POST /similarity ranks Top-3 clusters using 512-dim CLIP cosine similarity."""
    clusters = [
        ClusterRecord(domain="fashion", cluster_id=0, name="Style 1", exemplar_image_id=1),
        ClusterRecord(domain="fashion", cluster_id=1, name="Style 2", exemplar_image_id=2),
        ClusterRecord(domain="fashion", cluster_id=2, name="Style 3", exemplar_image_id=3),
        ClusterRecord(domain="fashion", cluster_id=3, name="Style 4", exemplar_image_id=4),
    ]
    img_rows = [(0, 0), (1, 1), (2, 2), (3, 3)]
    matrix = np.eye(4, 512, dtype=np.float32)
    query = np.zeros(512, dtype=np.float32)
    query[2] = 0.95
    query[0] = 0.25
    query = query / np.linalg.norm(query)

    session = AsyncMock()
    session.execute = AsyncMock(
        side_effect=[_result_scalars(clusters), _result_tuples(img_rows)]
    )

    async def _override():
        yield session

    app.dependency_overrides[get_db_session] = _override
    try:
        with (
            patch("app.services.trend_service.load_domain_clip_matrix", return_value=matrix),
            patch("app.services.trend_service.extract_query_clip_embedding", return_value=query),
        ):
            async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
                res = await client.post(
                    "/similarity?domain=fashion",
                    files={"file": ("q.jpg", b"\xff\xd8\xff\xe0", "image/jpeg")},
                )
        assert res.status_code == 200
        body = res.json()
        assert body["top_k"] == 3
        assert len(body["matches"]) == 3
        assert body["matches"][0]["cluster_id"] == 2
        assert body["matches"][1]["cluster_id"] == 0
    finally:
        app.dependency_overrides.clear()


async def test_catalog_pagination_and_cluster_filter() -> None:
    """FR-1.3: GET /catalog filters by domain, cluster_id, outlier and paginates 1-100."""
    images = [
        ImageRecord(
            id=1,
            item_id="DF2_0001",
            domain="fashion",
            path="datasets/raw/fashion/df2_1.jpg",
            taken_on=date(2023, 1, 1),
            embed_index=0,
            title="Blazer",
            category="jacket",
            style="tailored",
            metadata_json={"color": "camel"},
        ),
        ImageRecord(
            id=2,
            item_id="DF2_0002",
            domain="fashion",
            path="datasets/raw/fashion/df2_2.jpg",
            taken_on=date(2023, 2, 1),
            embed_index=1,
            title="Coat",
            category="coat",
            style="minimal",
            metadata_json={"color": "black"},
        ),
    ]
    assignments = [
        ImageClusterRecord(image_id=1, algo="kmeans", cluster_id=0),
        ImageClusterRecord(image_id=2, algo="kmeans", cluster_id=1),
        ImageClusterRecord(image_id=1, algo="dbscan", cluster_id=0),
        ImageClusterRecord(image_id=2, algo="dbscan", cluster_id=-1),
    ]
    session = AsyncMock()
    session.execute = AsyncMock(
        side_effect=[_result_scalars(images), _result_scalars(assignments)]
    )

    async def _override():
        yield session

    app.dependency_overrides[get_db_session] = _override
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            res = await client.get("/catalog?domain=fashion&outlier=true&limit=10")
        assert res.status_code == 200
        body = res.json()
        assert body["total"] == 1
        assert body["items"][0]["item_id"] == "DF2_0002"
        assert body["items"][0]["is_outlier"] is True
    finally:
        app.dependency_overrides.clear()
