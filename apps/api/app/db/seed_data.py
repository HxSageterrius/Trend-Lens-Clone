"""Deterministic seed dataset and visual signature helpers for TrendLens 2.0."""

from datetime import date, timedelta
import hashlib
from pathlib import Path

import numpy as np
from numpy.typing import NDArray

from app.db.models import TrendForecast, VisualCluster, VisualItem

EMBEDDING_DIM = 16


def compute_bytes_signature(data: bytes, dim: int = EMBEDDING_DIM) -> NDArray[np.float32]:
    """Compute a deterministic L2-normalized vector signature from image bytes."""
    digest = hashlib.sha256(data).digest()
    # Expand digest deterministically to `dim` floats in [-1, 1]
    raw = np.array(
        [((digest[i % len(digest)] + i * 17) % 256) / 127.5 - 1.0 for i in range(dim)],
        dtype=np.float32,
    )
    norm = float(np.linalg.norm(raw))
    return raw if norm == 0.0 else (raw / norm).astype(np.float32)


def get_seed_clusters() -> list[VisualCluster]:
    """Return curated K-Means visual clusters for Fashion and Automobiles."""
    return [
        VisualCluster(
            id=1,
            domain="fashion",
            cluster_index=0,
            label="Tailored Camel & Neutral Outerwear",
            item_count=142,
        ),
        VisualCluster(
            id=2,
            domain="fashion",
            cluster_index=1,
            label="Minimalist Monochrome Footwear",
            item_count=118,
        ),
        VisualCluster(
            id=3,
            domain="fashion",
            cluster_index=2,
            label="Structured Formal Tailoring",
            item_count=96,
        ),
        VisualCluster(
            id=4,
            domain="automobiles",
            cluster_index=0,
            label="Aerodynamic Sport Sedans",
            item_count=134,
        ),
        VisualCluster(
            id=5,
            domain="automobiles",
            cluster_index=1,
            label="Sculpted Electric Crossovers",
            item_count=109,
        ),
        VisualCluster(
            id=6,
            domain="automobiles",
            cluster_index=2,
            label="Heritage Grand Tourers",
            item_count=74,
        ),
    ]


def get_seed_items() -> list[VisualItem]:
    """Return curated catalog items (including DBSCAN outliers) for both domains."""
    return [
        VisualItem(
            id=1,
            domain="fashion",
            external_id="fsh-coat-001",
            title="Tailored Camel Trench Coat",
            image_path="/images/sample-coat.jpg",
            observed_date=date(2025, 11, 12),
            cluster_id=1,
            is_outlier=False,
            attributes={
                "category": "outerwear",
                "season": "fall",
                "color": "camel",
                "gender": "women",
                "brand": "Atelier Nord",
            },
        ),
        VisualItem(
            id=2,
            domain="fashion",
            external_id="fsh-snk-002",
            title="Minimalist Off-White Sneakers",
            image_path="/images/sample-sneakers.jpg",
            observed_date=date(2025, 10, 4),
            cluster_id=2,
            is_outlier=False,
            attributes={
                "category": "footwear",
                "season": "all-season",
                "color": "white",
                "gender": "unisex",
                "brand": "Studio Step",
            },
        ),
        VisualItem(
            id=3,
            domain="fashion",
            external_id="fsh-blz-003",
            title="Structured Navy Wool Blazer",
            image_path="/images/sample-blazer.jpg",
            observed_date=date(2025, 12, 1),
            cluster_id=3,
            is_outlier=False,
            attributes={
                "category": "tailoring",
                "season": "winter",
                "color": "navy",
                "gender": "men",
                "brand": "Savile Cut",
            },
        ),
        VisualItem(
            id=4,
            domain="fashion",
            external_id="fsh-tote-004",
            title="Structured Pebbled Leather Tote",
            image_path="/images/sample-tote.jpg",
            observed_date=date(2026, 1, 18),
            cluster_id=1,
            is_outlier=True,
            attributes={
                "category": "accessories",
                "season": "spring",
                "color": "black",
                "gender": "women",
                "brand": "Verve Goods",
            },
        ),
        VisualItem(
            id=5,
            domain="automobiles",
            external_id="auto-sdn-001",
            title="Metallic Blue Sport Sedan",
            image_path="/images/sample-sedan.jpg",
            observed_date=date(2025, 9, 20),
            cluster_id=4,
            is_outlier=False,
            attributes={
                "body_style": "sedan",
                "make": "bavaria",
                "model_year": 2025,
                "powertrain": "hybrid",
                "color": "blue",
            },
        ),
        VisualItem(
            id=6,
            domain="automobiles",
            external_id="auto-gt-002",
            title="Charcoal Fastback Grand Tourer",
            image_path="/images/hero-banner.jpg",
            observed_date=date(2026, 1, 10),
            cluster_id=6,
            is_outlier=True,
            attributes={
                "body_style": "coupe",
                "make": "stuttgart",
                "model_year": 2026,
                "powertrain": "ev",
                "color": "charcoal",
            },
        ),
    ]


def get_seed_forecasts() -> list[TrendForecast]:
    """Return historical and Prophet-forecasted points for all seeded clusters."""
    points: list[TrendForecast] = []
    start = date(2021, 1, 1)
    idx = 1
    for cluster in get_seed_clusters():
        base = 18.0 + (cluster.cluster_index * 3.0)
        slope = 3.5 if cluster.domain == "fashion" else 4.2
        for year_offset in range(7):
            ds = start + timedelta(days=365 * year_offset)
            is_forecast = year_offset >= 4
            val = base + slope * year_offset
            spread = 2.0 + (year_offset - 3) * 2.5 if is_forecast else 1.5
            points.append(
                TrendForecast(
                    id=idx,
                    domain=cluster.domain,
                    cluster_id=cluster.id,
                    ds=ds,
                    actual_y=None if is_forecast else val,
                    yhat=val,
                    yhat_lower=max(0.0, val - spread),
                    yhat_upper=val + spread,
                    is_forecast=is_forecast,
                )
            )
            idx += 1
    return points


def get_seed_embeddings(items: list[VisualItem]) -> NDArray[np.float32]:
    """Build deterministic normalized embeddings from actual image bytes when available."""
    if not items:
        return np.empty((0, 0), dtype=np.float32)
    repo_root = Path(__file__).resolve().parents[4]
    public_dir = repo_root / "apps" / "web" / "public"
    vectors: list[NDArray[np.float32]] = []
    for item in items:
        rel_path = item.image_path.lstrip("/")
        image_file = public_dir / rel_path
        if image_file.is_file():
            vectors.append(compute_bytes_signature(image_file.read_bytes()))
        else:
            vectors.append(
                compute_bytes_signature(
                    f"{item.domain}:{item.external_id}:{item.title}".encode("utf-8")
                )
            )
    return np.vstack(vectors).astype(np.float32)
