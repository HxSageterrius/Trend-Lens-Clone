"""Honest SRS v1.3 services for catalog, trends, forecasts, similarity, and image serving."""

from collections import defaultdict
from datetime import date
from functools import lru_cache
import json
import os
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from google import genai
import numpy as np
from numpy.typing import NDArray
from sqlalchemy import select
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import REPO_ROOT, Settings, get_settings
from app.db.models import (
    ClusterRecord,
    ForecastRecord,
    ImageClusterRecord,
    ImageRecord,
    TrendRecord,
)
from app.domains.base import DomainAdapter
from app.domains.registry import get_domain_registry
from app.schemas.trends import (
    AssistantRequest,
    AssistantResponse,
    CatalogItemOut,
    CatalogResponse,
    ClusterTrendOut,
    ForecastResponse,
    MonthlyHistoryPointOut,
    SimilarityClusterMatchOut,
    SimilarityResponse,
    TrendsResponse,
    YearlyForecastPointOut,
    YearlyShareOut,
)
from trendlens_ml.embeddings import ClipEmbeddingExtractor, l2_normalize

ALLOWED_IMAGE_TYPES: frozenset[str] = frozenset({"image/jpeg", "image/png", "image/webp"})

PROVENANCE_DISCLOSURES: dict[str, str] = {
    "fashion": (
        "Fashion catalogue (79 images: 43 project-assembled stock images with hand-authored "
        "DeepFashion2-schema annotations + 36 FSH images). Timestamps are deterministically "
        "simulated across 60 months (2021-01 to 2025-12, seed 42)."
    ),
    "cars": (
        "Cars catalogue (45 images, Stanford Cars academic subset, 1993-2012 models). "
        "Model years are parsed from filenames; month and day are deterministically simulated."
    ),
}


def resolve_domain_adapter(domain: str) -> DomainAdapter:
    """Resolve a registered DomainAdapter ('fashion' | 'cars') or raise HTTP 404."""
    registry = get_domain_registry()
    try:
        return registry.get(domain)
    except KeyError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Unknown domain '{domain}'. Available: {registry.list_domains()}",
        ) from exc


async def validate_image_upload(file: UploadFile, max_upload_size_mb: int) -> bytes:
    """Validate uploaded query image MIME type and 5 MB limit (FR-4.2, NFR-7)."""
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


@lru_cache
def _get_clip_extractor(model_name: str) -> ClipEmbeddingExtractor:
    """Keep CLIP ViT-B/32 loaded in memory across requests (NFR-1)."""
    return ClipEmbeddingExtractor(model_name=model_name, device="cpu")


def extract_query_clip_embedding(image_bytes: bytes, settings: Settings) -> NDArray[np.float32]:
    """Embed uploaded query image using the same CLIP ViT-B/32 model as the catalogue."""
    try:
        extractor = _get_clip_extractor(settings.clip_model_name)
        return extractor.extract_bytes(image_bytes)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"CLIP embedding extractor unavailable: {exc}",
        ) from exc


def load_domain_clip_matrix(domain: str, settings: Settings) -> NDArray[np.float32]:
    """Load persisted 512-dim CLIP .npy matrix or raise 503 if unavailable (FR-4.3)."""
    npy_path = settings.datasets_dir / "processed" / f"{domain}_clip_embeddings.npy"
    if not npy_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"No CLIP embeddings found for domain '{domain}'. Run ml/run_pipeline.py first.",
        )
    matrix = np.load(npy_path).astype(np.float32)
    if matrix.ndim != 2 or matrix.shape[0] == 0:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"CLIP embedding matrix for '{domain}' is empty or invalid.",
        )
    return l2_normalize(matrix)


def _raise_db_unavailable(exc: Exception) -> None:
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=f"Database unavailable — check PostgreSQL and run migrations/pipeline ({exc}).",
    ) from exc


async def get_trends_summary(
    session: AsyncSession, domain: str, settings: Settings
) -> TrendsResponse:
    """Return clusters, yearly shares, trajectory labels, and DBSCAN noise stats from PostgreSQL."""
    resolve_domain_adapter(domain)
    try:
        clusters = list(
            (
                await session.execute(
                    select(ClusterRecord)
                    .where(ClusterRecord.domain == domain)
                    .order_by(ClusterRecord.cluster_id.asc())
                )
            )
            .scalars()
            .all()
        )
        images = list(
            (
                await session.execute(
                    select(ImageRecord)
                    .where(ImageRecord.domain == domain)
                    .order_by(ImageRecord.embed_index.asc())
                )
            )
            .scalars()
            .all()
        )
        assignments = list(
            (
                await session.execute(
                    select(ImageClusterRecord)
                    .join(ImageRecord, ImageClusterRecord.image_id == ImageRecord.id)
                    .where(ImageRecord.domain == domain)
                )
            )
            .scalars()
            .all()
        )
        trends = list(
            (
                await session.execute(
                    select(TrendRecord)
                    .where(TrendRecord.domain == domain)
                    .order_by(TrendRecord.cluster_id.asc(), TrendRecord.year.asc())
                )
            )
            .scalars()
            .all()
        )
    except (SQLAlchemyError, OSError) as exc:
        _raise_db_unavailable(exc)

    kmeans_counts: dict[int, int] = defaultdict(int)
    dbscan_noise_count = 0
    for row in assignments:
        if row.algo == "kmeans":
            kmeans_counts[row.cluster_id] += 1
        elif row.algo == "dbscan" and row.cluster_id == -1:
            dbscan_noise_count += 1

    trends_by_cluster: dict[int, list[YearlyShareOut]] = defaultdict(list)
    for t in trends:
        trends_by_cluster[t.cluster_id].append(
            YearlyShareOut(year=t.year, share=t.share, label=t.label)
        )

    out_clusters: list[ClusterTrendOut] = []
    for c in clusters:
        c_trends = trends_by_cluster.get(c.cluster_id, [])
        latest_label = c_trends[-1].label if c_trends else "Stable"
        out_clusters.append(
            ClusterTrendOut(
                cluster_id=c.cluster_id,
                name=c.name,
                item_count=kmeans_counts.get(c.cluster_id, 0),
                exemplar_image_id=c.exemplar_image_id,
                exemplar_url=f"/images/{c.exemplar_image_id}" if c.exemplar_image_id else None,
                silhouette_score=c.silhouette_score,
                trajectory=latest_label,
                yearly_shares=c_trends,
            )
        )

    return TrendsResponse(
        domain=domain,
        mode=settings.trendlens_mode,
        total_images=len(images),
        dbscan_noise_count=dbscan_noise_count,
        provenance_note=PROVENANCE_DISCLOSURES.get(domain, ""),
        clusters=out_clusters,
    )


async def get_cluster_forecast_detail(
    session: AsyncSession, domain: str, cluster_id: int
) -> ForecastResponse:
    """Return monthly history + Prophet 2026-2028 yearly forecast + holdout MAPE."""
    resolve_domain_adapter(domain)
    try:
        cluster = (
            await session.execute(
                select(ClusterRecord).where(
                    ClusterRecord.domain == domain,
                    ClusterRecord.cluster_id == cluster_id,
                )
            )
        ).scalar_one_or_none()
        if cluster is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Cluster {cluster_id} not found for domain '{domain}'.",
            )

        forecast_rows = list(
            (
                await session.execute(
                    select(ForecastRecord)
                    .where(
                        ForecastRecord.domain == domain,
                        ForecastRecord.cluster_id == cluster_id,
                    )
                    .order_by(ForecastRecord.year.asc())
                )
            )
            .scalars()
            .all()
        )
        trend_rows = list(
            (
                await session.execute(
                    select(TrendRecord)
                    .where(
                        TrendRecord.domain == domain,
                        TrendRecord.cluster_id == cluster_id,
                    )
                    .order_by(TrendRecord.year.asc())
                )
            )
            .scalars()
            .all()
        )
        img_rows = list(
            (
                await session.execute(
                    select(ImageRecord.taken_on, ImageClusterRecord.cluster_id)
                    .join(ImageClusterRecord, ImageRecord.id == ImageClusterRecord.image_id)
                    .where(
                        ImageRecord.domain == domain,
                        ImageClusterRecord.algo == "kmeans",
                    )
                )
            ).all()
        )
    except HTTPException:
        raise
    except (SQLAlchemyError, OSError) as exc:
        _raise_db_unavailable(exc)

    monthly_totals: dict[date, int] = defaultdict(int)
    monthly_cluster: dict[date, int] = defaultdict(int)
    for taken_on, cid in img_rows:
        m = date(taken_on.year, taken_on.month, 1)
        monthly_totals[m] += 1
        if cid == cluster_id:
            monthly_cluster[m] += 1

    history = [
        MonthlyHistoryPointOut(
            ds=m,
            share=round((monthly_cluster[m] / monthly_totals[m]) * 100.0, 2),
        )
        for m in sorted(monthly_totals.keys())
    ]

    holdout_mape = forecast_rows[0].holdout_mape if forecast_rows else None
    holdout_wape = forecast_rows[0].holdout_wape if forecast_rows else None
    engine = forecast_rows[0].engine if forecast_rows else "Prophet"
    trajectory = trend_rows[-1].label if trend_rows else "Stable"

    return ForecastResponse(
        domain=domain,
        cluster_id=cluster_id,
        cluster_name=cluster.name,
        engine=engine,
        interval_level="80%",
        holdout_mape=round(holdout_mape, 2) if holdout_mape is not None else None,
        holdout_wape=round(holdout_wape, 2) if holdout_wape is not None else None,
        trajectory=trajectory,
        history=history,
        forecasts=[
            YearlyForecastPointOut(
                year=r.year,
                yhat=round(r.yhat, 2),
                lower=round(r.lower, 2),
                upper=round(r.upper, 2),
            )
            for r in forecast_rows
        ],
    )


async def get_catalog_items(
    session: AsyncSession,
    domain: str,
    cluster_id: int | None = None,
    q: str | None = None,
    outlier: bool | None = None,
    limit: int = 24,
    offset: int = 0,
) -> CatalogResponse:
    """Return paginated catalog items (`limit` 1-100) from PostgreSQL (FR-1.3)."""
    resolve_domain_adapter(domain)
    try:
        images = list(
            (
                await session.execute(
                    select(ImageRecord)
                    .where(ImageRecord.domain == domain)
                    .order_by(ImageRecord.id.asc())
                )
            )
            .scalars()
            .all()
        )
        assignments = list(
            (
                await session.execute(
                    select(ImageClusterRecord)
                    .join(ImageRecord, ImageClusterRecord.image_id == ImageRecord.id)
                    .where(ImageRecord.domain == domain)
                )
            )
            .scalars()
            .all()
        )
    except (SQLAlchemyError, OSError) as exc:
        _raise_db_unavailable(exc)

    kmeans_map: dict[int, int] = {}
    dbscan_map: dict[int, int] = {}
    for row in assignments:
        if row.algo == "kmeans":
            kmeans_map[row.image_id] = row.cluster_id
        elif row.algo == "dbscan":
            dbscan_map[row.image_id] = row.cluster_id

    serialized: list[CatalogItemOut] = []
    for img in images:
        km_cid = kmeans_map.get(img.id)
        db_cid = dbscan_map.get(img.id)
        is_out = db_cid == -1

        if cluster_id is not None and km_cid != cluster_id:
            continue
        if outlier is not None and is_out is not outlier:
            continue
        if q:
            needle = q.strip().lower()
            haystack = " ".join(
                [
                    img.title,
                    img.item_id,
                    img.category or "",
                    img.style or "",
                    *(str(v) for v in img.metadata_json.values()),
                ]
            ).lower()
            if needle not in haystack:
                continue

        serialized.append(
            CatalogItemOut(
                id=img.id,
                item_id=img.item_id,
                domain=img.domain,
                path=img.path,
                image_url=f"/images/{img.id}",
                taken_on=img.taken_on,
                embed_index=img.embed_index,
                title=img.title,
                category=img.category,
                style=img.style,
                cluster_id=km_cid,
                dbscan_cluster_id=db_cid,
                is_outlier=is_out,
                metadata=img.metadata_json,
            )
        )

    total = len(serialized)
    page = serialized[offset : offset + limit]
    return CatalogResponse(domain=domain, total=total, limit=limit, offset=offset, items=page)


async def search_similar_clusters(
    session: AsyncSession,
    domain: str,
    image_bytes: bytes,
    settings: Settings,
) -> SimilarityResponse:
    """Embed query with CLIP and return Top-3 visually similar clusters (FR-4.1, FR-4.3)."""
    resolve_domain_adapter(domain)
    matrix = load_domain_clip_matrix(domain, settings)

    try:
        clusters = list(
            (
                await session.execute(
                    select(ClusterRecord)
                    .where(ClusterRecord.domain == domain)
                    .order_by(ClusterRecord.cluster_id.asc())
                )
            )
            .scalars()
            .all()
        )
        img_rows = list(
            (
                await session.execute(
                    select(ImageRecord.embed_index, ImageClusterRecord.cluster_id)
                    .join(ImageClusterRecord, ImageRecord.id == ImageClusterRecord.image_id)
                    .where(
                        ImageRecord.domain == domain,
                        ImageClusterRecord.algo == "kmeans",
                    )
                )
            ).all()
        )
    except (SQLAlchemyError, OSError) as exc:
        _raise_db_unavailable(exc)

    if not clusters or not img_rows:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=f"No clustered data loaded for domain '{domain}'. Run ml/run_pipeline.py first.",
        )

    query_vec = extract_query_clip_embedding(image_bytes, settings)
    if matrix.shape[1] != query_vec.shape[0]:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                f"Embedding dimension mismatch: catalog={matrix.shape[1]}, query={query_vec.shape[0]}."
            ),
        )

    scores = matrix @ query_vec
    cluster_scores: dict[int, list[float]] = defaultdict(list)
    for embed_idx, cid in img_rows:
        if 0 <= embed_idx < len(scores):
            cluster_scores[int(cid)].append(float(scores[embed_idx]))

    ranked: list[SimilarityClusterMatchOut] = []
    for c in clusters:
        c_sims = sorted(cluster_scores.get(c.cluster_id, []), reverse=True)
        if not c_sims:
            continue
        # Aggregate cluster similarity via mean of top-3 member matches (stable & discriminative)
        top_members = c_sims[: min(3, len(c_sims))]
        agg_sim = float(np.mean(top_members))
        ranked.append(
            SimilarityClusterMatchOut(
                cluster_id=c.cluster_id,
                name=c.name,
                similarity=round(agg_sim, 4),
                item_count=len(c_sims),
                exemplar_image_id=c.exemplar_image_id,
                exemplar_url=f"/images/{c.exemplar_image_id}" if c.exemplar_image_id else None,
            )
        )

    ranked.sort(key=lambda m: m.similarity, reverse=True)
    return SimilarityResponse(domain=domain, top_k=3, matches=ranked[:3])


async def resolve_image_disk_path(session: AsyncSession, image_id: int) -> Path:
    """Resolve an image record's disk path safely inside REPO_ROOT."""
    try:
        img = (
            await session.execute(select(ImageRecord).where(ImageRecord.id == image_id))
        ).scalar_one_or_none()
    except (SQLAlchemyError, OSError) as exc:
        _raise_db_unavailable(exc)

    if img is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Image {image_id} not found.",
        )

    resolved = (REPO_ROOT / img.path).resolve()
    if REPO_ROOT.resolve() not in resolved.parents or not resolved.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Image file missing on disk for image {image_id}.",
        )
    return resolved


def _infer_recommended_route(
    domain: str, question: str, cluster_id: int | None, first_cluster_id: int | None
) -> str | None:
    """Suggest the most relevant frontend route matching the user's intent."""
    q = question.lower()
    if any(tok in q for tok in ("similarity", "clip", "lens", "upload", "scan")):
        return f"/lens-scan?domain={domain}"
    if any(tok in q for tok in ("outlier", "dbscan", "noise", "catalog", "item")):
        return f"/explore?domain={domain}"
    if any(tok in q for tok in ("report", "export", "csv", "json")):
        return f"/reports?domain={domain}"
    target_cluster = cluster_id if cluster_id is not None else first_cluster_id
    if target_cluster is not None and any(tok in q for tok in ("cluster", "prophet", "forecast", "mape")):
        return f"/clusters/{target_cluster}?domain={domain}"
    if any(tok in q for tok in ("trend", "chart")):
        return f"/trends?domain={domain}"
    return None


async def ask_gemini_assistant(
    session: AsyncSession,
    payload: AssistantRequest,
    settings: Settings,
) -> AssistantResponse:
    """Answer user questions using Gemini Interactions API grounded in live PostgreSQL data."""
    resolve_domain_adapter(payload.domain)
    api_key = (settings.gemini_api_key or os.environ.get("GEMINI_API_KEY") or "").strip()
    if not api_key:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                "GEMINI_API_KEY is not configured. Set GEMINI_API_KEY in apps/api/.env "
                "and restart the API server to enable the Gemini AI Assistant."
            ),
        )

    trends_summary = await get_trends_summary(session, payload.domain, settings)
    outliers_page = await get_catalog_items(
        session, domain=payload.domain, outlier=True, limit=12, offset=0
    )

    try:
        forecast_rows = list(
            (
                await session.execute(
                    select(ForecastRecord)
                    .where(ForecastRecord.domain == payload.domain)
                    .order_by(ForecastRecord.cluster_id.asc(), ForecastRecord.year.asc())
                )
            )
            .scalars()
            .all()
        )
    except (SQLAlchemyError, OSError) as exc:
        _raise_db_unavailable(exc)

    forecasts_by_cluster: dict[int, list[dict[str, object]]] = defaultdict(list)
    cluster_eval: dict[int, dict[str, object]] = {}
    for row in forecast_rows:
        forecasts_by_cluster[row.cluster_id].append(
            {
                "year": row.year,
                "yhat": round(row.yhat, 2),
                "lower_80": round(row.lower, 2),
                "upper_80": round(row.upper, 2),
            }
        )
        cluster_eval[row.cluster_id] = {
            "engine": row.engine,
            "holdout_mape_pct": round(row.holdout_mape, 2) if row.holdout_mape is not None else None,
            "holdout_wape_pct": round(row.holdout_wape, 2) if row.holdout_wape is not None else None,
        }

    grounding_payload = {
        "domain": payload.domain,
        "total_images": trends_summary.total_images,
        "dbscan_noise_count": trends_summary.dbscan_noise_count,
        "provenance_note": trends_summary.provenance_note,
        "focus_cluster_id": payload.cluster_id,
        "clusters": [
            {
                "cluster_id": c.cluster_id,
                "name": c.name,
                "item_count": c.item_count,
                "silhouette_score": c.silhouette_score,
                "trajectory": c.trajectory,
                "yearly_shares": [
                    {"year": s.year, "share_pct": round(s.share, 2), "label": s.label}
                    for s in c.yearly_shares
                ],
                "forecast_meta": cluster_eval.get(c.cluster_id),
                "forecasts": forecasts_by_cluster.get(c.cluster_id, []),
            }
            for c in trends_summary.clusters
        ],
        "sample_dbscan_outliers": [
            {
                "item_id": item.item_id,
                "title": item.title,
                "category": item.category,
                "style": item.style,
                "taken_on": item.taken_on.isoformat(),
            }
            for item in outliers_page.items
        ],
    }

    system_instruction = (
        "You are the TrendLens 2.0 Visual Trend Intelligence assistant.\n"
        "Strict honesty rules (SRS v1.3 FR-6.1, FR-6.2, FR-5.2, FR-5.4):\n"
        "1. Answer ONLY from the verified PostgreSQL grounding JSON below.\n"
        "2. NEVER invent cluster counts, forecast values, similarity percentages, or items. "
        "If `total_images` is 0 or requested data is absent, explicitly state that no pipeline "
        "data is loaded for this domain yet.\n"
        "3. When discussing forecasts, always report the `engine` (`Prophet` or "
        "`Statistical Engine — Prophet Fallback`), the 80% uncertainty interval `[lower_80, upper_80]`, "
        "and the 6-month holdout MAPE.\n"
        "4. Keep responses concise, factual, and cite exact cluster names/IDs from the context.\n\n"
        f"LIVE_POSTGRESQL_CONTEXT:\n{json.dumps(grounding_payload, indent=2)}"
    )

    request_kwargs: dict[str, object] = {
        "model": settings.gemini_model,
        "system_instruction": system_instruction,
        "input": payload.question.strip(),
        "generation_config": {"thinking_level": "low", "max_output_tokens": 1500},
    }
    if payload.previous_interaction_id:
        request_kwargs["previous_interaction_id"] = payload.previous_interaction_id

    try:
        async with genai.Client(api_key=api_key).aio as aclient:
            interaction = await aclient.interactions.create(**request_kwargs)
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Gemini API request failed: {exc}",
        ) from exc

    answer_text = (getattr(interaction, "output_text", None) or "").strip()
    if not answer_text:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="Gemini API returned an empty response.",
        )

    first_cid = trends_summary.clusters[0].cluster_id if trends_summary.clusters else None
    return AssistantResponse(
        domain=payload.domain,
        model=settings.gemini_model,
        answer=answer_text,
        interaction_id=str(getattr(interaction, "id", "")),
        grounded_clusters=len(trends_summary.clusters),
        grounded_images=trends_summary.total_images,
        recommended_route=_infer_recommended_route(
            payload.domain, payload.question, payload.cluster_id, first_cid
        ),
    )
