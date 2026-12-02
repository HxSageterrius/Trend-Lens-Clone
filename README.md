# TrendLens 2.0

AI-powered visual trend discovery, clustering, similarity retrieval, and Prophet time-series forecasting platform for **Fashion** and **Cars**, implemented against **SRS v1.3**.

> **Status:** SRS v1.3 Implementation — Next.js 15 App Router frontend, FastAPI REST service, PostgreSQL 5-table schema with Alembic migrations, and offline PyTorch CLIP ViT-B/32 + ResNet-50 + K-Means + DBSCAN + Prophet pipeline.

## Stack & Architecture

- **Frontend (`apps/web/`)**: Next.js 15 App Router (`/`, `/explore`, `/lens-scan`, `/trends`, `/clusters/[clusterId]`, `/assistant`, `/reports`, `/guide`, `/settings`), TypeScript, Tailwind CSS. Bound strictly to the live API on `:8000` (no hardcoded preview counts, charts, or similarity scores).
- **Backend (`apps/api/`)**: FastAPI on `:8000` exposing SRS Section 3.3 endpoints at root and `/api/v1` (`/health`, `/domains`, `/trends`, `/forecast`, `/similarity`, `/images/{image_id}`, `/catalog`, `/assistant` via Google GenAI Interactions API), SQLAlchemy Async ORM, Alembic migrations (`0001_srs_v1_3_schema`), `fashion` & `cars` domain adapters, 5 MB upload guard.
- **ML Pipeline (`ml/`)**:
  - CLIP ViT-B/32 (`openai/clip-vit-base-patch32`, 512-dim, L2-normalized) + ResNet-50 baseline (2048-dim).
  - K-Means clustering with cosine silhouette selection across `k in [4, 10]`.
  - DBSCAN outlier audit searching `eps in [0.15, 0.20, 0.25, 0.30, 0.35, 0.40, 0.50]`, `min_samples=3` (`-1 = noise` stored in `image_clusters` separately from `kmeans`).
  - Facebook Prophet per-cluster forecasting (36-month horizon rolled up to 2026–2028, 80% prediction interval, 6-month holdout MAPE, ±5 pp YoY trajectory classification).
- **Datasets (`datasets/`)**:
  - `fashion`: 79 real images (43 DeepFashion2-schema items + 36 FSH images) across 60 simulated months (`2021-01` to `2025-12`, seed 42).
  - `cars`: 45 Stanford Cars academic subset images (`1993–2012` models parsed from filenames).

## Setup & Execution

1. Configure `.env` and `apps/api/.env` (see `.env.example` and `apps/api/.env.example`), setting `DATABASE_URL` and `TRENDLENS_MODE=live`.
2. Migrate PostgreSQL (5 tables: `images`, `clusters`, `image_clusters`, `trends`, `forecasts`):
   ```bash
   cd apps/api
   uv run alembic upgrade head
   ```
3. Run the offline ML pipeline (`ingest -> CLIP + ResNet -> K-Means + DBSCAN -> trends -> Prophet -> PostgreSQL`):
   ```bash
   uv run python ml/run_pipeline.py --domain all
   ```
4. Start API (`:8000`) & Web (`:3000`):
   ```bash
   uv run --directory apps/api uvicorn app.main:app --host 127.0.0.1 --port 8000
   pnpm --filter @trendlens/web dev
   ```
5. Run test suites & review evaluation evidence in `notebooks/evaluation.ipynb`, `docs/EVALUATION_AND_RUNBOOK.md`, and `docs/evidence/`.
