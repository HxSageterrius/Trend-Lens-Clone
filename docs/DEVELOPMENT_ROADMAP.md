# TrendLens 2.0 — Development Roadmap

This roadmap structures the Final Year Project into clear, verifiable phases. Each phase has defined deliverables and exit criteria before advancing.

---

## Phase 1: Project Foundation *(Current Phase)*
- **Objective**: Establish monorepo architecture, engineering standards, Git hygiene, and documentation.
- **Deliverables**:
  - Git initialization + `.gitignore` + `.env.example` + `README.md`
  - `docs/PROJECT_OVERVIEW.md`
  - `docs/SYSTEM_ARCHITECTURE.md`
  - `docs/TECH_STACK.md`
  - `docs/DEVELOPMENT_ROADMAP.md`
  - `docs/DEVELOPMENT_GUIDELINES.md`
- **Exit Criteria**: User reviews and approves all Phase 1 deliverables and folder structure.

---

## Phase 2: Environment, Tooling & Database Setup
- **Objective**: Initialize `apps/web`, `apps/api`, `ml/`, and PostgreSQL without business logic yet.
- **Tasks**:
  - Scaffold `apps/web` with Next.js, TypeScript, Tailwind CSS via `pnpm`.
  - Scaffold `apps/api` and `ml/` with `pyproject.toml` via `uv`.
  - Configure PostgreSQL connection, SQLAlchemy models, and initial Alembic migration.
  - Implement `/api/v1/health` endpoint and `pydantic-settings` configuration loader.
- **Exit Criteria**: `GET /api/v1/health` returns `200 OK` with verified PostgreSQL connectivity; Next.js dev server boots cleanly.

---

## Phase 3: Dataset Curation, Domain Adapters & ML Core
- **Objective**: Build the reusable `trendlens_ml` package and domain-specific adapters.
- **Tasks**:
  - Document and ingest curated Fashion and Automobile datasets into `datasets/raw/` and `datasets/processed/` (gitignored).
  - Implement `DomainAdapter` interface + `FashionAdapter` and `AutomobileAdapter`.
  - Implement CLIP + PyTorch batch embedding pipeline in `ml/`.
  - Implement K-Means clustering, DBSCAN outlier detection, Cosine similarity retrieval, and Facebook Prophet forecasting in `ml/`.
  - Persist embeddings/clusters/outliers/forecasts into PostgreSQL.
- **Exit Criteria**: Offline ML pipeline runs end-to-end on both domains with passing `pytest` unit tests.

---

## Phase 4: FastAPI Backend & REST Endpoints
- **Objective**: Expose ML capabilities and PostgreSQL data through clean, validated REST APIs.
- **Tasks**:
  - Implement `/api/v1/domains` registry endpoint.
  - Implement `/api/v1/{domain}/search` (image upload + Cosine similarity retrieval).
  - Implement `/api/v1/{domain}/clusters` and `/api/v1/{domain}/outliers`.
  - Implement `/api/v1/{domain}/forecasts/{cluster_id}`.
  - Add file upload validation, CORS configuration, and API integration tests (`pytest`).
- **Exit Criteria**: Full OpenAPI spec verified; all API integration tests pass for both `fashion` and `automobiles`.

---

## Phase 5: Next.js Frontend & Visual UX
- **Objective**: Build the responsive, domain-agnostic web application.
- **Tasks**:
  - Build typed API client in `apps/web/src/lib/`.
  - Implement persistent Domain Switcher (`Fashion` ↔ `Automobiles`).
  - Implement Visual Search view (drag-and-drop image upload + similarity results grid).
  - Implement Cluster Explorer & Outlier Discovery views.
  - Implement Interactive Trend Forecast charts (historical series + Prophet confidence bands).
- **Exit Criteria**: All user flows work seamlessly across both domains in the browser; TypeScript (`tsc`) and linter pass cleanly.

---

## Phase 6: Testing, Evaluation & FYP Documentation
- **Objective**: Validate system quality, ML metrics, and prepare final FYP artifacts.
- **Tasks**:
  - Run cross-service E2E tests (`tests/e2e/`).
  - Evaluate clustering quality (silhouette score), retrieval relevance, and Prophet forecast error (MAE/RMSE/MAPE).
  - Finalize user guide, architecture diagrams, and demo dataset scripts.
- **Exit Criteria**: All automated tests pass; evaluation metrics documented for FYP thesis/defense.
