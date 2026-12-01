# TrendLens 2.0 — Technology Stack

## 1. Stack Overview

| Layer | Technology | Role in TrendLens 2.0 |
| --- | --- | --- |
| **Frontend Framework** | Next.js (App Router) + React | Server/client rendering, routing, and modular UI architecture |
| **Frontend Language & Styling** | TypeScript + Tailwind CSS | End-to-end type safety and utility-first responsive design |
| **Backend Framework** | Python + FastAPI | High-performance async REST API with automatic OpenAPI 3.1 docs |
| **Data Validation & Config** | Pydantic v2 + `pydantic-settings` | Strict request/response schemas and fail-fast env validation |
| **Database** | PostgreSQL | Relational storage for items, clusters, outliers, and forecasts |
| **ORM / Migrations** | SQLAlchemy 2.0 + Alembic + `asyncpg` | Type-safe database models and reproducible schema migrations |
| **Visual Embeddings** | CLIP (`open-clip-torch`) + PyTorch | Semantic image feature extraction across Fashion & Automobiles |
| **Clustering & Outliers** | scikit-learn (K-Means, DBSCAN) | Visual style grouping and emerging/anomalous trend detection |
| **Image Retrieval** | Cosine Similarity (NumPy / scikit-learn) | Fast top-k nearest-neighbor visual search |
| **Time-Series Forecasting** | Facebook Prophet (`prophet`) | Trend trajectory forecasting with seasonality & confidence intervals |
| **Python Package Manager** | `uv` | Fast, deterministic Python virtualenvs and lockfiles (`pyproject.toml`) |
| **JS Package Manager** | `pnpm` | Fast, disk-efficient Node.js workspace dependency management |

---

## 2. Detailed Component Justification

### Frontend (`apps/web`)
- **Next.js + React + TypeScript**: Provides a structured App Router architecture, strong TypeScript ergonomics, and clean separation between server/client components.
- **Tailwind CSS**: Enables rapid, consistent styling without heavy CSS-in-JS runtime overhead.
- **Charting (Phase 5)**: Lightweight React charting library (e.g., Recharts) for rendering Prophet historical + forecast confidence bands.

### Backend (`apps/api`)
- **FastAPI**: Ideal for ML-backed Python services due to native async support, Pydantic v2 validation, and automatic Swagger/OpenAPI documentation that keeps the frontend and backend contracts synchronized.
- **PostgreSQL**: Reliable relational engine supporting structured metadata, JSONB domain attributes, and indexed cluster/forecast queries.

### Machine Learning (`ml/`)
- **PyTorch + CLIP**: Pretrained Vision-Language embeddings capture high-level visual semantics (garment cut, fabric texture, car silhouette, grille/headlight styling) without requiring domain-specific supervised retraining from scratch.
- **K-Means**: Partitions each domain's embedding space into interpretable visual style clusters.
- **DBSCAN**: Density-based clustering identifies low-density points as outliers—ideal for surfacing emerging micro-trends or design anomalies.
- **Cosine Similarity**: Standard L2-normalized dot product metric for CLIP embedding retrieval.
- **Facebook Prophet**: Handles irregular or seasonal trend series cleanly and outputs interpretable uncertainty intervals (`yhat_lower`, `yhat_upper`).

---

## 3. Dependency Management Plan (No Packages Installed Yet)

Per Phase 1 rules, **no packages are installed yet**. When Phase 2 begins:

1. **Python (`apps/api` and `ml/`)**:
   - Managed exclusively with **`uv`** (`uv sync`, `uv add`) using `pyproject.toml` and `uv.lock`.
   - Global `pip install` is strictly prohibited.
   - `ml/` will be installed as an editable local dependency (`trendlens-ml`) into `apps/api` so the backend imports ML pipelines cleanly without code duplication.
2. **Frontend (`apps/web`)**:
   - Managed exclusively with **`pnpm`** (`pnpm install`, `pnpm add`) using `package.json` and `pnpm-lock.yaml`.
3. **Database**:
   - PostgreSQL 16+ (local service or Docker Compose) configured via `DATABASE_URL` in `.env`.
