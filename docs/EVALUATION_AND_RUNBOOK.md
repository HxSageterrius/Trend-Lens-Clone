# TrendLens 2.0 — Evaluation & Local Runbook

## 1. Local Setup & Running the Platform

### Prerequisites
- Python 3.11+ with `uv`
- Node.js 20+ with `pnpm`
- PostgreSQL 16 (via Docker Compose or local installation)

### 1.1 Environment Configuration
Copy the example templates and set your local database credentials:
```bat
copy .env.example .env
copy apps\api\.env.example apps\api\.env
copy apps\web\.env.example apps\web\.env.local
```

### 1.2 Start PostgreSQL & Run Migrations
```bat
docker compose up -d
cd apps\api
.venv\Scripts\alembic.exe upgrade head
```

### 1.3 Start Backend (FastAPI) & Frontend (Next.js)
```bat
:: Terminal 1 — FastAPI (http://localhost:8000/api/v1/docs)
cd apps\api
.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000

:: Terminal 2 — Next.js (http://localhost:3000)
cd apps\web
pnpm run dev
```

---

## 2. Verification & Test Commands

```bat
:: 1. ML Core Unit Tests
ml\.venv\Scripts\pytest.exe ml\tests -v

:: 2. FastAPI Backend Unit & Integration Tests
apps\api\.venv\Scripts\pytest.exe apps\api\tests -c apps\api\pyproject.toml -v

:: 3. Cross-Service E2E Contract Tests
apps\api\.venv\Scripts\pytest.exe tests\e2e -c apps\api\pyproject.toml -v

:: 4. Frontend Typecheck & Production Build
apps\web\node_modules\.bin\tsc.cmd --noEmit -p apps\web\tsconfig.json
apps\web\node_modules\.bin\next.cmd build apps\web
```

---

## 3. ML Evaluation Methodology (FYP Defense Reference)

| Component | Algorithm | Primary Evaluation Metric |
| --- | --- | --- |
| **Visual Embeddings** | CLIP (`ViT-B-32`) + PyTorch | L2 norm = 1.0; embedding extraction throughput |
| **Visual Clustering** | K-Means (`n_clusters` tuned per domain) | Cosine Silhouette Score & Inertia |
| **Outlier Detection** | DBSCAN (`eps`, `min_samples`, cosine metric) | Noise ratio (`-1` cluster percentage) & qualitative inspection |
| **Image Retrieval** | Cosine Similarity (`embeddings @ query`) | Precision@k / Recall@k on labeled validation pairs |
| **Trend Forecasting** | Facebook Prophet | Holdout MAE and RMSE (`evaluate_forecast_error`) |
