# TrendLens 2.0 — System Architecture

## 1. Architectural Principles

TrendLens 2.0 is designed as a **modular monorepo** with strict separation of concerns:

- **Domain-Agnostic Core, Domain-Specific Adapters**: Computer vision, clustering, outlier detection, similarity search, and forecasting are completely independent of whether an image depicts a jacket or a sedan. Domain differences are isolated behind a `DomainAdapter` interface.
- **Configuration Over Hardcoding**: Model names, dataset paths, database URLs, CORS origins, and upload limits are injected via environment variables and validated at startup.
- **Explicit API Contracts**: The Next.js frontend communicates exclusively with the FastAPI backend over versioned REST endpoints (`/api/v1/...`), backed by Pydantic schemas and FastAPI's auto-generated OpenAPI 3.1 specification.
- **No Unnecessary Abstractions**: Plain Python modules, typed interfaces, and direct PostgreSQL persistence—avoiding premature microservices or heavy message brokers.

---

## 2. Monorepo Directory Structure

```text
trendlens-2.0/
├── .github/
│   └── workflows/                    # CI pipelines (lint, typecheck, pytest)
├── apps/
│   ├── web/                          # Next.js (App Router) + React + TypeScript + Tailwind CSS
│   │   ├── src/
│   │   │   ├── app/                  # App Router pages & layouts
│   │   │   ├── components/           # Reusable UI primitives (cards, charts, uploaders)
│   │   │   ├── features/             # Feature modules (search, clusters, outliers, forecasts)
│   │   │   ├── lib/                  # Typed REST client, env config, formatting helpers
│   │   │   └── types/                # TypeScript DTOs aligned with FastAPI schemas
│   │   ├── .env.example
│   │   └── package.json
│   └── api/                          # FastAPI REST API backend (Python)
│       ├── app/
│       │   ├── api/                  # Versioned REST routers (/api/v1/...)
│       │   ├── core/                 # Settings (pydantic-settings), logging, CORS, exceptions
│       │   ├── db/                   # PostgreSQL engine, ORM models, Alembic migrations
│       │   ├── domains/              # Domain isolation layer
│       │   │   ├── base.py           # DomainAdapter Protocol
│       │   │   ├── registry.py       # Domain registry ("fashion", "automobiles")
│       │   │   ├── fashion/          # Fashion dataset & metadata adapter
│       │   │   └── automobiles/      # Automobile dataset & metadata adapter
│       │   ├── schemas/              # Pydantic request/response DTOs
│       │   ├── services/             # Domain-agnostic orchestration services
│       │   └── main.py               # FastAPI application factory
│       ├── tests/                    # Backend unit & API integration tests (pytest)
│       ├── .env.example
│       └── pyproject.toml
├── ml/                               # Standalone, reusable ML & CV package (`trendlens_ml`)
│   ├── src/
│   │   └── trendlens_ml/
│   │       ├── embeddings/           # CLIP + PyTorch visual feature extraction
│   │       ├── clustering/           # K-Means visual clustering
│   │       ├── outliers/             # DBSCAN outlier detection
│   │       ├── retrieval/            # Cosine similarity search & indexing
│   │       ├── forecasting/          # Facebook Prophet time-series forecasting
│   │       └── config.py             # Typed ML configuration
│   ├── tests/                        # ML unit tests (pytest)
│   └── pyproject.toml
├── datasets/                         # Local dataset storage (gitignored raw/processed)
│   ├── raw/                          # Immutable raw datasets (gitignored)
│   ├── processed/                    # Normalized manifests & embeddings (gitignored)
│   └── README.md                     # Dataset sources, licenses, and ingestion guide
├── docs/                             # Phase 1 architecture & engineering documentation
│   ├── PROJECT_OVERVIEW.md
│   ├── SYSTEM_ARCHITECTURE.md
│   ├── TECH_STACK.md
│   ├── DEVELOPMENT_ROADMAP.md
│   └── DEVELOPMENT_GUIDELINES.md
├── tests/                            # Cross-service end-to-end tests
│   └── e2e/
├── .env.example                      # Root environment template
├── .gitignore                        # Git ignore rules
└── README.md                         # Project entry point
```

---

## 3. High-Level System & Data Flow

```mermaid
flowchart LR
    subgraph Datasets["Datasets (Local / Gitignored)"]
        F["Fashion Raw Data"]
        A["Automobile Raw Data"]
    end

    subgraph Adapters["Domain Adapters (apps/api/app/domains)"]
        FA["FashionAdapter"]
        AA["AutomobileAdapter"]
    end

    subgraph ML["Reusable ML Core (ml/trendlens_ml)"]
        CLIP["CLIP + PyTorch\n(Visual Embeddings)"]
        KM["K-Means\n(Visual Clustering)"]
        DB["DBSCAN\n(Outlier Detection)"]
        COS["Cosine Similarity\n(Image Retrieval)"]
        PR["Facebook Prophet\n(Trend Forecasting)"]
    end

    subgraph Storage["PostgreSQL"]
        PG[("Items, Metadata,\nClusters, Outliers,\nForecasts")]
    end

    subgraph Backend["FastAPI Backend (apps/api)"]
        API["REST API (/api/v1)"]
    end

    subgraph Frontend["Next.js Frontend (apps/web)"]
        UI["Domain-Agnostic UI\n(Search, Clusters, Forecasts)"]
    end

    F --> FA --> CLIP
    A --> AA --> CLIP
    CLIP --> KM --> PG
    CLIP --> DB --> PG
    CLIP --> COS
    PG --> PR --> PG
    PG <--> API
    COS <--> API
    CLIP <--> API
    API <-->|HTTP / JSON + Multipart| UI
```

---

## 4. Reusable Core vs. Domain-Specific Modules

| Layer | Independent & Reusable Across Both Domains | Domain-Specific (Isolated in `domains/`) |
| --- | --- | --- |
| **ML (`ml/`)** | CLIP embedding extractor, PyTorch image transforms, K-Means clustering, DBSCAN outlier detector, Cosine similarity retriever, Prophet forecaster | None — ML operates purely on tensors, vectors, and `(ds, y)` series |
| **Backend (`apps/api`)** | FastAPI routers, `SearchService`, `ClusterService`, `ForecastService`, PostgreSQL base schemas, CORS/error middleware | `FashionAdapter` & `AutomobileAdapter` (CSV/JSON manifest parsing, domain-specific attribute validation & display labels) |
| **Database (`PostgreSQL`)** | Core tables (`items`, `clusters`, `trend_series`, `forecasts`) partitioned by `domain` column | Domain-specific attributes stored in a structured `attributes` JSONB column validated by the adapter |
| **Frontend (`apps/web`)** | Domain switcher, image upload dropzone, similarity results grid, cluster explorer, outlier badge, Prophet forecast chart | Domain configuration metadata fetched from `/api/v1/domains` (labels, sample filters, attribute keys) |

### The `DomainAdapter` Pattern
Every domain registers an adapter implementing a common protocol:
- `domain_id`: `"fashion"` | `"automobiles"`
- `display_name`: Human-readable name
- `parse_record(raw_row) -> NormalizedItem`: Maps raw dataset columns into the unified item schema + validated `attributes` dict
- `supported_filters() -> list[FilterSpec]`: Exposes domain-specific metadata filters to the UI dynamically

This ensures adding a third domain in the future requires **only** a new adapter module—zero changes to ML, core services, or UI components.

---

## 5. Frontend ↔ Backend Communication

1. **Transport**: REST over HTTP/1.1 or HTTP/2 using JSON for structured payloads and `multipart/form-data` for image uploads.
2. **Base Path**: `/api/v1` (e.g., `NEXT_PUBLIC_API_BASE_URL=http://localhost:8000/api/v1`).
3. **Planned Endpoint Groups**:
   - `GET /api/v1/health` — Liveness & database connectivity check.
   - `GET /api/v1/domains` — Lists registered domains and their filter metadata.
   - `POST /api/v1/{domain}/search` — Accepts an uploaded image, extracts its CLIP embedding, and returns top-k Cosine-similar items.
   - `GET /api/v1/{domain}/clusters` — Lists K-Means visual clusters, representative thumbnails, and item counts.
   - `GET /api/v1/{domain}/outliers` — Lists DBSCAN-flagged emerging/anomalous visual items.
   - `GET /api/v1/{domain}/forecasts/{cluster_id}` — Returns historical series + Prophet forecast (`yhat`, `yhat_lower`, `yhat_upper`).
4. **CORS & Validation**:
   - FastAPI enforces an explicit `ALLOWED_ORIGINS` list from environment config.
   - Image uploads are validated for MIME type (`image/jpeg`, `image/png`, `image/webp`) and maximum byte size (`MAX_UPLOAD_SIZE_MB`) before entering the ML pipeline.

---

## 6. Security & Environment-Variable Strategy

- **Zero Secrets in Git**: `.env` is gitignored; only `.env.example` templates are committed.
- **Backend Validation**: `apps/api/app/core/config.py` uses `pydantic-settings` to load and validate `DATABASE_URL`, `ALLOWED_ORIGINS`, and ML paths at startup (fail-fast).
- **Frontend Isolation**: Only non-sensitive public configuration (`NEXT_PUBLIC_API_BASE_URL`) is exposed to Next.js client bundles. Database credentials and internal file paths never leave the backend.
