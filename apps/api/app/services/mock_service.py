"""Mock-mode data service (SRS v1.3 Section 3.3, TRENDLENS_MODE=mock).

Serves the committed offline pipeline outputs under ``datasets/processed``
(manifests + pipeline summaries) read-only, so the API can be demonstrated
without PostgreSQL. Only data that actually exists in those files is
served; anything that genuinely needs the live database (similarity
search, live forecasts, the Gemini assistant) returns an explicit
"not available in mock mode" error instead of fabricated numbers
(FR-4.3, FR-6.1, FR-6.2).

Image IDs in mock mode follow the same numbering a fresh live database
produces: the pipeline inserts fashion rows first, so fashion items are
IDs 1-79 and cars items are IDs 80-124.
"""

import csv
import json
from datetime import date
from pathlib import Path

from fastapi import HTTPException, status

from app.core.config import REPO_ROOT, Settings
from app.schemas.trends import (
    CatalogItemOut,
    CatalogResponse,
    ClusterTrendOut,
    TrendsResponse,
)
from app.services.trend_service import PROVENANCE_DISCLOSURES

MOCK_NOTE = (
    "Mock mode (TRENDLENS_MODE=mock): figures come from the committed offline "
    "pipeline outputs under datasets/processed, not a live database. "
    "Yearly shares and per-image cluster assignments are not stored in those "
    "files, so they are reported as unavailable rather than estimated."
)


def _processed_dir(settings: Settings) -> Path:
    return settings.datasets_dir / "processed"


def _load_pipeline_summary(domain: str, settings: Settings) -> dict:
    """Load the committed pipeline summary for a domain or raise an honest 503."""
    summary_path = _processed_dir(settings) / f"{domain}_pipeline_summary.json"
    if not summary_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                f"No processed pipeline data for domain '{domain}' in mock mode. "
                "Run ml/run_pipeline.py first."
            ),
        )
    return json.loads(summary_path.read_text(encoding="utf-8"))


def _load_manifest(domain: str, settings: Settings) -> list[dict[str, str]]:
    """Load the committed processed manifest for a domain or raise an honest 503."""
    manifest_path = _processed_dir(settings) / f"{domain}_manifest.csv"
    if not manifest_path.is_file():
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=(
                f"No processed manifest for domain '{domain}' in mock mode. "
                "Run ml/run_pipeline.py first."
            ),
        )
    with manifest_path.open("r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _mock_image_id(domain: str, row_index: int, fashion_count: int) -> int:
    """Global mock image ID: fashion rows come first, then cars rows."""
    return row_index + 1 if domain == "fashion" else row_index + 1 + fashion_count


def mock_unavailable(feature: str) -> None:
    """Raise an explicit 503 for a feature that needs the live database."""
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=(
            f"{feature} is not available in mock mode (TRENDLENS_MODE=mock). "
            "Start the API in live mode with PostgreSQL running."
        ),
    )


def get_mock_trends_summary(domain: str, settings: Settings) -> TrendsResponse:
    """Build the /trends response from the committed pipeline summary (no DB)."""
    summary = _load_pipeline_summary(domain, settings)
    domain_silhouette = summary.get("clip_silhouette")
    clusters = [
        ClusterTrendOut(
            cluster_id=int(c["cluster_id"]),
            name=c["name"],
            item_count=int(c["item_count"]),
            exemplar_image_id=None,
            exemplar_url=None,
            silhouette_score=domain_silhouette,
            trajectory=c["trajectory"],
            yearly_shares=[],  # not stored in the pipeline summary; see MOCK_NOTE
        )
        for c in summary.get("clusters", [])
    ]
    return TrendsResponse(
        domain=domain,
        mode="mock",
        total_images=int(summary.get("image_count", 0)),
        dbscan_noise_count=int(summary.get("dbscan_noise_count", 0)),
        provenance_note=f"{PROVENANCE_DISCLOSURES.get(domain, '')} {MOCK_NOTE}",
        clusters=clusters,
    )


def get_mock_catalog_items(
    domain: str,
    settings: Settings,
    cluster_id: int | None = None,
    q: str | None = None,
    outlier: bool | None = None,
    limit: int = 24,
    offset: int = 0,
) -> CatalogResponse:
    """Build the /catalog response from the committed manifest (no DB).

    Per-image cluster assignments are not stored in the manifest, so a
    cluster_id filter (or outlier=True) honestly matches nothing in mock
    mode instead of inventing assignments.
    """
    if cluster_id is not None or outlier is True:
        return CatalogResponse(domain=domain, mode="mock", total=0, limit=limit, offset=offset, items=[])

    rows = _load_manifest(domain, settings)
    fashion_count = len(_load_manifest("fashion", settings)) if domain == "cars" else len(rows)
    serialized: list[CatalogItemOut] = []
    for idx, row in enumerate(rows):
        if q:
            needle = q.strip().lower()
            haystack = " ".join(
                [
                    row.get("title", ""),
                    row.get("item_id", ""),
                    row.get("category", ""),
                    row.get("style", ""),
                    row.get("metadata_json", ""),
                ]
            ).lower()
            if needle not in haystack:
                continue
        serialized.append(
            CatalogItemOut(
                id=_mock_image_id(domain, idx, fashion_count),
                item_id=row["item_id"],
                domain=domain,
                path=row["image_path"],
                image_url=f"/images/{_mock_image_id(domain, idx, fashion_count)}",
                taken_on=date.fromisoformat(row["taken_on"]),
                embed_index=idx,
                title=row["title"],
                category=row.get("category") or None,
                style=row.get("style") or None,
                cluster_id=None,
                dbscan_cluster_id=None,
                is_outlier=False,
                metadata=json.loads(row["metadata_json"]) if row.get("metadata_json") else {},
            )
        )

    total = len(serialized)
    return CatalogResponse(
        domain=domain,
        mode="mock",
        total=total,
        limit=limit,
        offset=offset,
        items=serialized[offset : offset + limit],
    )


def resolve_mock_image_disk_path(image_id: int, settings: Settings) -> Path:
    """Resolve a mock image ID to its on-disk file via the manifests (no DB)."""
    if image_id < 1:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Image {image_id} not found.",
        )
    # Fashion rows occupy the first IDs, cars rows follow (same order the
    # pipeline inserts them into a fresh live database).
    fashion_count = len(_load_manifest("fashion", settings))
    if image_id <= fashion_count:
        domain, row_index = "fashion", image_id - 1
    else:
        domain, row_index = "cars", image_id - 1 - fashion_count

    rows = _load_manifest(domain, settings)
    if row_index >= len(rows):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Image {image_id} not found.",
        )
    resolved = (REPO_ROOT / rows[row_index]["image_path"]).resolve()
    if REPO_ROOT.resolve() not in resolved.parents or not resolved.is_file():
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Image file missing on disk for image {image_id}.",
        )
    return resolved
