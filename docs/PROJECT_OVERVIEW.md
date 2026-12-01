# TrendLens 2.0 — Project Overview

## 1. Executive Summary

**TrendLens 2.0** is an AI-powered visual trend discovery, similarity retrieval, and time-series forecasting platform developed as a Final Year Project (FYP). Built from the ground up with a clean, modular monorepo architecture, TrendLens 2.0 analyzes large-scale visual catalogs across two distinct industries:

1. **Fashion & Clothing** (apparel, silhouettes, seasonal styles, streetwear, accessories)
2. **Automobiles** (vehicle body styles, exterior design language, generational aesthetics)

Instead of relying solely on manual tagging or text-only metadata, TrendLens 2.0 extracts semantic visual embeddings using **CLIP** and **PyTorch**, groups recurring visual aesthetics via **K-Means**, isolates emerging or anomalous designs using **DBSCAN**, retrieves visually similar items via **Cosine similarity**, and forecasts cluster adoption trajectories using **Facebook Prophet**.

---

## 2. Problem Statement

Designers, merchandisers, automotive analysts, and market researchers face three recurring challenges when tracking visual trends:

1. **Unstructured Visual Volume**: Thousands of new product images appear across seasons and model years, making manual categorization slow and inconsistent.
2. **Cold-Start & Emerging Trend Blindness**: Keyword search fails when a new aesthetic has no established label yet. Visual outlier detection is needed to surface early-stage design shifts.
3. **Reactive vs. Predictive Decisions**: Most visual dashboards only show historical popularity; teams need quantitative forecasts of whether a visual cluster is accelerating, plateauing, or declining.

---

## 3. Core Objectives

- **Dual-Domain Visual Intelligence**: Support both Fashion & Clothing and Automobiles through a single reusable ML and API core paired with lightweight domain-specific data adapters.
- **Semantic Visual Search**: Allow users to upload a reference image and retrieve top-k visually similar items within the selected domain using Cosine similarity over CLIP embeddings.
- **Automated Trend Discovery**: Cluster visual catalogs into coherent style groups (K-Means) and flag emerging/niche aesthetics as outliers (DBSCAN).
- **Time-Series Trend Forecasting**: Aggregate cluster frequencies over time and forecast future adoption trajectories with confidence intervals using Facebook Prophet.
- **Clean, Scalable Engineering**: Enforce strict separation of concerns across `apps/web`, `apps/api`, `ml/`, and `datasets/`, with typed contracts, environment-driven configuration, and reproducible dependency management.

---

## 4. Target Users

| Persona | Domain | Primary Use Case |
| --- | --- | --- |
| Fashion Merchandiser / Buyer | Fashion | Discover rising garment clusters and forecast next-season demand. |
| Apparel Designer | Fashion | Upload mood-board/reference images to find visually similar catalog items and outlier styles. |
| Automotive Design Analyst | Automobiles | Track shifts in body-style aesthetics and exterior design clusters across model years. |
| Market Researcher / Academic | Both | Compare cluster growth rates, outlier emergence, and forecast accuracy across visual datasets. |

---

## 5. Key Capabilities & Scope

### In Scope (TrendLens 2.0)
- **Visual Embedding Pipeline**: Batch and single-image feature extraction using CLIP (`ViT-B-32` / configurable) on PyTorch.
- **Unsupervised Clustering & Outlier Detection**: K-Means cluster assignment + DBSCAN noise/anomaly flagging per domain.
- **Visual Similarity Retrieval**: Fast Cosine similarity search against normalized embedding vectors.
- **Time-Series Forecasting**: Prophet-based trend forecasting per visual cluster (`ds`, `y`, `yhat`, `yhat_lower`, `yhat_upper`).
- **Interactive Web Platform**: Next.js + React + TypeScript + Tailwind CSS interface featuring a domain switcher, visual search, cluster explorer, outlier view, and forecast charts.
- **PostgreSQL Persistence**: Relational storage for item metadata, domain tags, cluster assignments, outlier flags, and precomputed forecast series.

### Out of Scope (Initial FYP Release)
- Multi-tenant enterprise billing or third-party OAuth SSO.
- Real-time social media scraping pipelines (datasets are ingested via curated batch manifests).
- Generative image synthesis (TrendLens 2.0 is an analytical discovery and forecasting platform).

---

## 6. Success Criteria

1. **Zero Core Duplication**: Fashion and Automobile workflows share 100% of the ML pipeline, REST service layer, and frontend feature components, differing only in domain adapters and configuration.
2. **End-to-End Reproducibility**: Fresh setup via `uv` (Python) and `pnpm` (Node.js) using `.env.example` templates with zero hardcoded secrets or paths.
3. **Measurable ML Quality**: Coherent visual clusters, meaningful DBSCAN outlier separation, accurate top-k visual retrieval, and evaluated Prophet forecast metrics (MAE / RMSE / MAPE on holdout periods).
4. **Responsive, Intuitive UI**: Clean, accessible interface allowing users to switch domains seamlessly and inspect visual trends without technical friction.
