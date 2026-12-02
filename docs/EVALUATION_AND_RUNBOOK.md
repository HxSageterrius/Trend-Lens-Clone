# TrendLens 2.0 — Evaluation Report & Verification Runbook (SRS v1.3)

## 1. End-to-End Dataset Ingestion & Manifests (`ml/run_pipeline.py` / `ml/src/trendlens_ml/prepare_data.py`)

| Domain | Total Images | Composition | Timestamp Provenance | Manifest |
|---|---:|---|---|---|
| `fashion` | 79 | 43 project-assembled stock photographs (DeepFashion2 schema: 13 categories, bounding boxes, style/pattern tags) + 36 FSH photographs | Deterministically simulated across 60 months (`2021-01` to `2025-12`, seed 42) | `datasets/processed/fashion_manifest.csv` |
| `cars` | 45 | Stanford Cars academic subset (`1993–2012` model years) | Real model year parsed from filenames; month/day deterministically simulated | `datasets/processed/cars_manifest.csv` |

Zero catalogue items or external URLs are fabricated. Dataset summary & run output are logged in `docs/evidence/pipeline_run.log`.

---

## 2. CLIP ViT-B/32 vs. ResNet-50 Baseline & Clustering Evaluation

Results computed directly over L2-normalized `.npy` embedding matrices (`datasets/processed/{domain}_clip_embeddings.npy` `[N, 512]` and `{domain}_resnet_embeddings.npy` `[N, 2048]`) in `notebooks/evaluation.ipynb`:

| Domain | Model | Optimal `k` (`[4, 10]`) | Best Cosine Silhouette | Leave-One-Out `Precision@1` | Leave-One-Out `Hit@3` |
|---|---|---:|---:|---:|---:|
| `fashion` (`n=79`) | **CLIP ViT-B/32 (512-dim)** | 10 | **0.2344** | **27.85%** | **45.57%** |
| `fashion` (`n=79`) | ResNet-50 Baseline (2048-dim) | 10 | 0.2221 | 24.05% | 44.30% |
| `cars` (`n=45`) | **CLIP ViT-B/32 (512-dim)** | 10 | 0.1139 | **44.44%** | 73.33% |
| `cars` (`n=45`) | ResNet-50 Baseline (2048-dim) | 4 | **0.1878** | 40.00% | **75.56%** |

### DBSCAN Outlier Audit (Cosine Space, `min_samples=3`)
- **`fashion`**: selected `eps = 0.20` (`6` dense clusters, **`38` noise `-1` items = `48.10%`**).
- **`cars`**: selected fallback `eps = 0.30` (`1` cluster, **`3` noise `-1` items = `6.67%`**).
- DBSCAN labels (`algo='dbscan'`) are stored independently alongside `kmeans` in `image_clusters` and never overwrite K-Means cluster assignments.

---

## 3. Prophet Forecasting & 6-Month Holdout MAPE

- **Configuration**: `Prophet(interval_width=0.80, yearly_seasonality=(span>=365 and n>=12))`, 36-month future horizon rolled up to `[2026, 2027, 2028]`, percentage share clamped to `[0.0%, 100.0%]`, trajectories labeled via ±5.0 percentage points YoY (`Emerging`, `Declining`, `Stable`).
- **Holdout Metric Disclosure**: Monthly series over `79` fashion items (`60` months) and `45` cars (`1993–2012`) are naturally zero-inflated (`0.0%` share in months with zero items in a cluster). Standard division by `y_true == 0` explodes unpredictably; therefore `compute_mape` computes zero-safe Weighted MAPE (`WAPE = sum(|y - yhat|) / sum(|y|) * 100`) with symmetric MAPE (`sMAPE`) fallback when all holdout months equal `0.0%`.
- **Measured Mean 6-Month Holdout Error across 10 clusters**:
  - **`fashion`**: **`146.34%`** (ranging from `66.67%` on `Style 4 (Y2K)` up to `268.07%` on `Style 5 (Denim)`).
  - **`cars`**: **`357.09%`** (reflecting sparse multi-year `1993–2012` observations extrapolated 14–16 years to `2026–2028`).

---

## 4. PostgreSQL Persistence & Verification Deviations

1. **Accepted ORM Deviation (Task 3)**: FastAPI (`apps/api`) retains SQLAlchemy 2.x Async ORM (`asyncpg`) mapped cleanly onto the exact 5 SRS tables (`images`, `clusters`, `image_clusters`, `trends`, `forecasts`) via `apps/api/schema.sql` and Alembic migration `0001_srs_v1_3_schema`, while offline ML batch persistence (`ml/run_pipeline.py`) uses `psycopg`.
2. **Local Database Execution**: Local Windows host runs PostgreSQL 18 (`postgresql-x64-18` on `localhost:5432`) without a Docker daemon installed; `docker-compose.yml` targets containerized Postgres for clean Linux/CI parity, while local verification ran against dedicated database `trendlens_v2`.
