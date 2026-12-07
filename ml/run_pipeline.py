"""End-to-end offline ML pipeline runner for TrendLens 2.0 (SRS v1.3 Task 2).

Stages per domain ('fashion', 'cars'):
  1. prepare_data   -> validated manifests under datasets/processed/
  2. embeddings     -> CLIP ViT-B/32 (512-dim) + ResNet-50 (2048-dim) .npy matrices
  3. clustering     -> K-Means (k in [4, 10] by cosine silhouette) + DBSCAN audit
  4. trends         -> yearly cluster shares (%) and trajectory labels
  5. forecasting    -> Prophet 36-month horizon rolled up to 2026-2028 + 6m holdout MAPE & WAPE
  6. database write -> upserts all 5 SRS PostgreSQL tables
"""

from __future__ import annotations

import argparse
from collections import defaultdict
import csv
from datetime import date
import json
import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
import numpy as np
import psycopg

from trendlens_ml.clustering import KMeansClusterer
from trendlens_ml.config import MLSettings
from trendlens_ml.embeddings import ClipEmbeddingExtractor, ResNet50Extractor
from trendlens_ml.forecasting import ProphetForecaster, TimeSeriesPoint, classify_trajectory
from trendlens_ml.outliers import DBSCANOutlierDetector
from trendlens_ml.prepare_data import prepare_all

REPO_ROOT = Path(__file__).resolve().parents[1]


def _load_manifest(manifest_path: Path) -> list[dict[str, str]]:
    if not manifest_path.is_file():
        raise FileNotFoundError(f"Manifest not found: {manifest_path}")
    with manifest_path.open("r", encoding="utf-8", newline="") as f:
        return list(csv.DictReader(f))


def _compute_monthly_shares(
    rows: list[dict[str, str]], labels: np.ndarray, k: int
) -> tuple[dict[int, list[TimeSeriesPoint]], dict[tuple[int, int], float]]:
    """Compute monthly share (%) series per cluster and yearly shares (%) per (cluster, year)."""
    monthly_totals: dict[date, int] = defaultdict(int)
    monthly_counts: dict[tuple[int, date], int] = defaultdict(int)
    yearly_totals: dict[int, int] = defaultdict(int)
    yearly_counts: dict[tuple[int, int], int] = defaultdict(int)

    for idx, row in enumerate(rows):
        d = date.fromisoformat(row["taken_on"])
        month_start = date(d.year, d.month, 1)
        cid = int(labels[idx])
        monthly_totals[month_start] += 1
        monthly_counts[(cid, month_start)] += 1
        yearly_totals[d.year] += 1
        yearly_counts[(cid, d.year)] += 1

    all_months = sorted(monthly_totals.keys())
    monthly_series: dict[int, list[TimeSeriesPoint]] = {}
    for cid in range(k):
        monthly_series[cid] = [
            TimeSeriesPoint(
                ds=m,
                y=(monthly_counts[(cid, m)] / monthly_totals[m]) * 100.0,
            )
            for m in all_months
        ]

    yearly_shares: dict[tuple[int, int], float] = {}
    for yr, total in yearly_totals.items():
        for cid in range(k):
            yearly_shares[(cid, yr)] = (yearly_counts[(cid, yr)] / total) * 100.0

    return monthly_series, yearly_shares


def _derive_cluster_name(rows: list[dict[str, str]], labels: np.ndarray, cluster_id: int) -> str:
    """Create a descriptive cluster name from its dominant style/category or generic fallback."""
    member_styles: dict[str, int] = defaultdict(int)
    for idx, row in enumerate(rows):
        if int(labels[idx]) == cluster_id:
            tag = (row.get("style") or row.get("category") or "").strip()
            if tag:
                member_styles[tag] += 1
    if not member_styles:
        return f"Style {cluster_id + 1}"
    top_tag = max(member_styles.items(), key=lambda kv: kv[1])[0]
    return f"Style {cluster_id + 1} ({top_tag.title()})"


def _normalize_db_url(url: str) -> str:
    """Convert SQLAlchemy asyncpg URL to standard libpq psycopg URL."""
    return url.replace("postgresql+asyncpg://", "postgresql://")


def _write_domain_to_postgres(
    db_url: str,
    domain: str,
    rows: list[dict[str, str]],
    kmeans_result: Any,
    dbscan_result: Any,
    cluster_names: dict[int, str],
    yearly_shares: dict[tuple[int, int], float],
    cluster_forecasts: dict[int, Any],
) -> None:
    """Upsert all 5 SRS PostgreSQL tables for one domain inside a single transaction."""
    conn_str = _normalize_db_url(db_url)
    with psycopg.connect(conn_str, connect_timeout=10) as conn:
        with conn.cursor() as cur:
            # Clear previous domain records cleanly (DBSCAN never overwrites K-Means)
            cur.execute("DELETE FROM forecasts WHERE domain = %s", (domain,))
            cur.execute("DELETE FROM trends WHERE domain = %s", (domain,))
            cur.execute(
                "DELETE FROM image_clusters WHERE image_id IN (SELECT id FROM images WHERE domain = %s)",
                (domain,),
            )
            cur.execute("DELETE FROM clusters WHERE domain = %s", (domain,))
            cur.execute("DELETE FROM images WHERE domain = %s", (domain,))

            image_db_ids: list[int] = []
            for idx, row in enumerate(rows):
                meta = json.loads(row["metadata_json"])
                cur.execute(
                    """
                    INSERT INTO images (item_id, domain, path, taken_on, embed_index, title, category, style, metadata)
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s::jsonb)
                    RETURNING id
                    """,
                    (
                        row["item_id"],
                        domain,
                        row["image_path"],
                        date.fromisoformat(row["taken_on"]),
                        idx,
                        row["title"],
                        row["category"],
                        row["style"],
                        json.dumps(meta),
                    ),
                )
                image_db_ids.append(int(cur.fetchone()[0]))

            for cid in range(kmeans_result.k):
                ex_idx = kmeans_result.exemplar_indices.get(cid)
                ex_db_id = image_db_ids[ex_idx] if ex_idx is not None else None
                cur.execute(
                    """
                    INSERT INTO clusters (domain, cluster_id, name, exemplar_image_id, silhouette_score)
                    VALUES (%s, %s, %s, %s, %s)
                    """,
                    (domain, cid, cluster_names[cid], ex_db_id, kmeans_result.silhouette),
                )

            for idx, img_id in enumerate(image_db_ids):
                cur.execute(
                    "INSERT INTO image_clusters (image_id, algo, cluster_id) VALUES (%s, %s, %s)",
                    (img_id, "kmeans", int(kmeans_result.labels[idx])),
                )
                cur.execute(
                    "INSERT INTO image_clusters (image_id, algo, cluster_id) VALUES (%s, %s, %s)",
                    (img_id, "dbscan", int(dbscan_result.labels[idx])),
                )

            all_years = sorted({yr for (_, yr) in yearly_shares.keys()})
            for cid in range(kmeans_result.k):
                summary = cluster_forecasts[cid]
                for yr_idx, yr in enumerate(all_years):
                    share = yearly_shares[(cid, yr)]
                    if yr_idx > 0:
                        prev_share = yearly_shares[(cid, all_years[yr_idx - 1])]
                        lbl = classify_trajectory(share - prev_share)
                    else:
                        lbl = summary.trajectory_label
                    cur.execute(
                        """
                        INSERT INTO trends (domain, cluster_id, year, share, label)
                        VALUES (%s, %s, %s, %s, %s)
                        """,
                        (domain, cid, yr, share, lbl),
                    )

                for yf in summary.yearly_forecasts:
                    cur.execute(
                        """
                        INSERT INTO forecasts (domain, cluster_id, year, yhat, lower, upper, holdout_mape, holdout_wape, engine)
                        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
                        """,
                        (
                            domain,
                            cid,
                            yf.year,
                            yf.yhat,
                            yf.lower,
                            yf.upper,
                            summary.holdout_mape,
                            summary.holdout_wape,
                            summary.engine,
                        ),
                    )
        conn.commit()


def run_domain_pipeline(
    domain: str,
    settings: MLSettings,
    clip_extractor: ClipEmbeddingExtractor,
    resnet_extractor: ResNet50Extractor,
    db_url: str | None,
    skip_db: bool = False,
) -> dict[str, Any]:
    """Run full SRS pipeline for a single domain ('fashion' or 'cars')."""
    processed_dir = REPO_ROOT / "datasets" / "processed"
    manifest_path = processed_dir / f"{domain}_manifest.csv"
    rows = _load_manifest(manifest_path)
    image_paths = [REPO_ROOT / r["image_path"] for r in rows]

    print(f"[{domain}] Extracting CLIP ViT-B/32 (512-dim) embeddings for {len(image_paths)} images...")
    clip_emb = clip_extractor.extract_batch(image_paths, batch_size=settings.embedding_batch_size)
    clip_path = processed_dir / f"{domain}_clip_embeddings.npy"
    np.save(clip_path, clip_emb)

    print(f"[{domain}] Extracting ResNet-50 (2048-dim) baseline embeddings...")
    resnet_emb = resnet_extractor.extract_batch(image_paths, batch_size=settings.embedding_batch_size)
    resnet_path = processed_dir / f"{domain}_resnet_embeddings.npy"
    np.save(resnet_path, resnet_emb)

    clusterer = KMeansClusterer(k_min=settings.kmeans_k_min, k_max=settings.kmeans_k_max)
    clip_km = clusterer.fit_predict(clip_emb)
    resnet_km = clusterer.fit_predict(resnet_emb)

    detector = DBSCANOutlierDetector(
        eps_grid=settings.dbscan_eps_grid,
        min_samples=settings.dbscan_min_samples,
        fallback_eps=settings.dbscan_fallback_eps,
        max_noise_ratio=settings.dbscan_max_noise_ratio,
    )
    dbscan_res = detector.detect(clip_emb)

    monthly_series, yearly_shares = _compute_monthly_shares(rows, clip_km.labels, clip_km.k)
    forecaster = ProphetForecaster(
        holdout_months=settings.holdout_months,
        target_years=settings.forecast_years,
    )

    cluster_names: dict[int, str] = {}
    cluster_forecasts: dict[int, Any] = {}
    for cid in range(clip_km.k):
        cluster_names[cid] = _derive_cluster_name(rows, clip_km.labels, cid)
        cluster_forecasts[cid] = forecaster.forecast_with_evaluation(
            monthly_series[cid], periods=settings.forecast_horizon_months
        )

    if not skip_db:
        if not db_url:
            raise ValueError("DATABASE_URL must be set unless --skip-db is passed.")
        _write_domain_to_postgres(
            db_url=db_url,
            domain=domain,
            rows=rows,
            kmeans_result=clip_km,
            dbscan_result=dbscan_res,
            cluster_names=cluster_names,
            yearly_shares=yearly_shares,
            cluster_forecasts=cluster_forecasts,
        )

    # Means over clusters where the metric is defined; None when no cluster
    # defines it (never 0.0 — that would fake a perfect forecast).
    mapes = [f.holdout_mape for f in cluster_forecasts.values() if f.holdout_mape is not None]
    wapes = [f.holdout_wape for f in cluster_forecasts.values() if f.holdout_wape is not None]
    summary = {
        "domain": domain,
        "image_count": len(rows),
        "clip_shape": list(clip_emb.shape),
        "resnet_shape": list(resnet_emb.shape),
        "clip_best_k": clip_km.k,
        "clip_silhouette": round(clip_km.silhouette or 0.0, 4),
        "resnet_best_k": resnet_km.k,
        "resnet_silhouette": round(resnet_km.silhouette or 0.0, 4),
        "dbscan_eps_used": dbscan_res.eps_used,
        "dbscan_clusters": dbscan_res.n_clusters,
        "dbscan_noise_count": dbscan_res.outlier_count,
        "dbscan_noise_ratio": round(dbscan_res.noise_ratio, 4),
        "dbscan_used_fallback": dbscan_res.used_fallback,
        "mean_holdout_mape": round(float(np.mean(mapes)), 2) if mapes else None,
        "mean_holdout_wape": round(float(np.mean(wapes)), 2) if wapes else None,
        "clusters": [
            {
                "cluster_id": cid,
                "name": cluster_names[cid],
                "item_count": int(np.sum(clip_km.labels == cid)),
                "trajectory": cluster_forecasts[cid].trajectory_label,
                "holdout_mape": (
                    round(cluster_forecasts[cid].holdout_mape, 2)
                    if cluster_forecasts[cid].holdout_mape is not None
                    else None
                ),
                "holdout_wape": (
                    round(cluster_forecasts[cid].holdout_wape, 2)
                    if cluster_forecasts[cid].holdout_wape is not None
                    else None
                ),
                "engine": cluster_forecasts[cid].engine,
                "yearly_forecasts": [
                    {
                        "year": yf.year,
                        "yhat": round(yf.yhat, 2),
                        "lower": round(yf.lower, 2),
                        "upper": round(yf.upper, 2),
                    }
                    for yf in cluster_forecasts[cid].yearly_forecasts
                ],
            }
            for cid in range(clip_km.k)
        ],
    }
    (processed_dir / f"{domain}_pipeline_summary.json").write_text(
        json.dumps(summary, indent=2), encoding="utf-8"
    )
    return summary


def main() -> None:
    load_dotenv(REPO_ROOT / ".env")
    load_dotenv(REPO_ROOT / "apps" / "api" / ".env")

    parser = argparse.ArgumentParser(description="Run TrendLens 2.0 offline ML pipeline (SRS v1.3).")
    parser.add_argument("--domain", choices=["fashion", "cars", "all"], default="all")
    parser.add_argument("--skip-db", action="store_true", help="Write .npy/JSON outputs without DB write.")
    args = parser.parse_args()

    prep_summary = prepare_all(REPO_ROOT)
    print("Prepared datasets:", json.dumps(prep_summary))

    settings = MLSettings()
    clip_extractor = ClipEmbeddingExtractor(model_name=settings.clip_model_name, device=settings.ml_device)
    resnet_extractor = ResNet50Extractor(device=settings.ml_device)
    db_url = os.environ.get("DATABASE_URL")

    domains = ["fashion", "cars"] if args.domain == "all" else [args.domain]
    results = {}
    for dom in domains:
        results[dom] = run_domain_pipeline(
            domain=dom,
            settings=settings,
            clip_extractor=clip_extractor,
            resnet_extractor=resnet_extractor,
            db_url=db_url,
            skip_db=args.skip_db,
        )
    print(json.dumps(results, indent=2))


if __name__ == "__main__":
    main()
