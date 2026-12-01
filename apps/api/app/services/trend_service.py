"""Domain-agnostic orchestration services for search, clusters, outliers, and forecasts."""

import logging
from pathlib import Path
import tempfile
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from fastapi import HTTPException, UploadFile, status
import numpy as np
from numpy.typing import NDArray
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import TrendForecast, VisualCluster, VisualItem
from app.db.seed_data import (
    compute_bytes_signature,
    get_seed_clusters,
    get_seed_forecasts,
    get_seed_items,
)
from app.domains.base import DomainAdapter
from app.domains.registry import get_domain_registry
from trendlens_ml.embeddings import ClipEmbeddingExtractor
from trendlens_ml.retrieval import CosineRetriever

logger = logging.getLogger(__name__)

ALLOWED_IMAGE_TYPES: frozenset[str] = frozenset({"image/jpeg", "image/png", "image/webp"})


def resolve_domain_adapter(domain: str) -> DomainAdapter:
    """Resolve a registered DomainAdapter or raise HTTP 404."""
    registry = get_domain_registry()
    try:
        return registry.get(domain)
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown domain '{domain}'. Available: {registry.list_domains()}",
        ) from exc


async def validate_image_upload(file: UploadFile, max_upload_size_mb: int) -> bytes:
    """Validate uploaded image MIME type and byte size."""
    if file.content_type not in ALLOWED_IMAGE_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported media type '{file.content_type}'. Allowed: {sorted(ALLOWED_IMAGE_TYPES)}",
        )
    content = await file.read()
    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )
    max_bytes = max_upload_size_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Uploaded file exceeds maximum size of {max_upload_size_mb} MB.",
        )
    return content


def fetch_image_bytes_from_url(image_url: str, max_upload_size_mb: int) -> bytes:
    """Fetch image bytes from an HTTP(S) URL with basic scheme and size validation."""
    parsed = urlparse(image_url)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Only valid http:// or https:// image URLs are supported.",
        )
    req = Request(image_url, headers={"User-Agent": "TrendLens/2.0"})
    max_bytes = max_upload_size_mb * 1024 * 1024
    try:
        with urlopen(req, timeout=8) as resp:  # noqa: S310 — scheme validated above
            content = resp.read(max_bytes + 1)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not fetch image from URL: {exc}",
        ) from exc

    if not content:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Fetched image URL returned empty content.",
        )
    if len(content) > max_bytes:
        raise HTTPException(
            status_code=status.HTTP_413_CONTENT_TOO_LARGE,
            detail=f"Remote image exceeds maximum size of {max_upload_size_mb} MB.",
        )
    return content


def extract_query_embedding_from_bytes(
    image_bytes: bytes,
    model_name: str = "ViT-B-32",
    pretrained: str = "laion2b_s34b_b79k",
    device: str = "auto",
) -> NDArray[np.float32]:
    """Extract CLIP embedding when available, falling back to deterministic byte signature."""
    try:
        extractor = ClipEmbeddingExtractor(
            model_name=model_name,
            pretrained=pretrained,
            device=device,
        )
        with tempfile.NamedTemporaryFile(suffix=".png", delete=True) as tmp:
            tmp.write(image_bytes)
            tmp.flush()
            return extractor.extract_image(Path(tmp.name))
    except ImportError:
        return compute_bytes_signature(image_bytes)


def rank_items_by_embedding(
    query_embedding: NDArray[np.float32],
    candidate_embeddings: NDArray[np.float32],
    items: list[VisualItem],
    top_k: int,
) -> list[tuple[VisualItem, float]]:
    """Rank domain items using CosineRetriever."""
    if not items or candidate_embeddings.shape[0] == 0:
        return []
    retriever = CosineRetriever(candidate_embeddings)
    matches = retriever.search(query_embedding, top_k=top_k)
    return [(items[m.index], m.score) for m in matches]


async def list_domain_clusters(
    session: AsyncSession, domain: str, limit: int = 50, offset: int = 0
) -> list[VisualCluster]:
    """Fetch K-Means visual clusters for a domain, falling back to seed data if DB is unavailable."""
    stmt = (
        select(VisualCluster)
        .where(VisualCluster.domain == domain)
        .order_by(VisualCluster.item_count.desc(), VisualCluster.id.asc())
        .limit(limit)
        .offset(offset)
    )
    try:
        result = await session.execute(stmt)
        rows = list(result.scalars().all())
        if rows:
            return rows
    except (SQLAlchemyError, OSError) as exc:
        logger.warning("Database unavailable while listing clusters for %s: %s", domain, exc)

    seeded = [c for c in get_seed_clusters() if c.domain == domain]
    return seeded[offset : offset + limit]


async def list_domain_items(
    session: AsyncSession,
    domain: str,
    q: str | None = None,
    attr_key: str | None = None,
    attr_val: str | None = None,
    is_outlier: bool | None = None,
    limit: int = 50,
    offset: int = 0,
) -> list[VisualItem]:
    """Fetch visual items for a domain with optional search and attribute filters."""
    stmt = select(VisualItem).where(VisualItem.domain == domain).order_by(VisualItem.id.asc())
    try:
        rows = list((await session.execute(stmt)).scalars().all())
    except (SQLAlchemyError, OSError) as exc:
        logger.warning("Database unavailable while listing items for %s: %s", domain, exc)
        rows = []

    if not rows:
        rows = [item for item in get_seed_items() if item.domain == domain]

    if is_outlier is not None:
        rows = [item for item in rows if item.is_outlier is is_outlier]
    if q:
        needle = q.strip().lower()
        rows = [
            item
            for item in rows
            if needle in item.title.lower()
            or needle in item.external_id.lower()
            or any(needle in str(v).lower() for v in item.attributes.values() if v is not None)
        ]
    if attr_key and attr_val:
        target = attr_val.strip().lower()
        rows = [
            item
            for item in rows
            if str(item.attributes.get(attr_key, "")).strip().lower() == target
        ]

    return rows[offset : offset + limit]


async def list_domain_outliers(
    session: AsyncSession, domain: str, limit: int = 50, offset: int = 0
) -> list[VisualItem]:
    """Fetch DBSCAN-flagged outlier items for a domain."""
    return await list_domain_items(
        session, domain=domain, is_outlier=True, limit=limit, offset=offset
    )


async def get_cluster_forecasts(
    session: AsyncSession, domain: str, cluster_id: int
) -> list[TrendForecast]:
    """Fetch historical and Prophet-forecasted points for a domain cluster."""
    try:
        cluster_stmt = select(VisualCluster).where(
            VisualCluster.id == cluster_id,
            VisualCluster.domain == domain,
        )
        cluster = (await session.execute(cluster_stmt)).scalar_one_or_none()
        if cluster is not None:
            stmt = (
                select(TrendForecast)
                .where(TrendForecast.domain == domain, TrendForecast.cluster_id == cluster_id)
                .order_by(TrendForecast.ds.asc())
            )
            rows = list((await session.execute(stmt)).scalars().all())
            if rows:
                return rows
    except (SQLAlchemyError, OSError) as exc:
        logger.warning("Database unavailable while fetching forecasts for %s: %s", domain, exc)

    seeded_cluster = next(
        (c for c in get_seed_clusters() if c.id == cluster_id and c.domain == domain),
        None,
    )
    if seeded_cluster is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Cluster {cluster_id} not found in domain '{domain}'.",
        )
    return [
        pt for pt in get_seed_forecasts() if pt.domain == domain and pt.cluster_id == cluster_id
    ]
