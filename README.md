# TrendLens 2.0

AI-powered visual trend discovery, clustering, similarity retrieval, and time-series forecasting platform for **Fashion & Clothing** and **Automobiles**.

> **Current Status:** Phase 1 — Project Foundation & Architecture Documentation (no application code or packages installed yet).

## Documentation

All architectural, technical, and engineering specifications live in [`docs/`](./docs/):

1. [Project Overview](./docs/PROJECT_OVERVIEW.md) — Vision, dual-domain scope, objectives, and success criteria.
2. [System Architecture](./docs/SYSTEM_ARCHITECTURE.md) — Monorepo structure, data flow, domain adapter pattern, and API contracts.
3. [Tech Stack](./docs/TECH_STACK.md) — Selected technologies, ML models, and dependency management (`pnpm` + `uv`).
4. [Development Roadmap](./docs/DEVELOPMENT_ROADMAP.md) — Phased FYP execution plan from foundation to evaluation.
5. [Development Guidelines](./docs/DEVELOPMENT_GUIDELINES.md) — Engineering standards, Git workflow, security, and testing rules.

## Planned Monorepo Layout

```text
trendlens-2.0/
├── apps/
│   ├── web/        # Next.js + React + TypeScript + Tailwind CSS
│   └── api/        # Python + FastAPI REST API + Domain Adapters
├── ml/             # Domain-agnostic CV/ML pipelines (CLIP, PyTorch, K-Means, DBSCAN, Prophet)
├── datasets/       # Local dataset storage (raw/ and processed/ gitignored)
├── docs/           # Architecture & engineering documentation
└── tests/          # Cross-service end-to-end tests
```
