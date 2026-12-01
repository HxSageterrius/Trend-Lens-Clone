# Datasets Directory (SRS v1.3)

## Real Project Datasets
- **`datasets/raw/fashion/`**:
  - `images/`: **79** fashion photographs (`39` `DF2_*`, `2` `DF2_SNEAKER_*`, `2` `DF2_BAG_*`, `36` `FSH_*`).
  - `annotations/`: **43** DeepFashion2-schema JSON files (`13` categories, `shop`/`user` pairs, bounding boxes, style/pattern).
  - `fashion_posts_metadata.csv`: Hand-authored metadata for the 43 DeepFashion2-schema items.
  - **Timestamp Disclosure**: Fashion dates are deterministically simulated across 60 months (`2021-01` to `2025-12`, `SEED = 42`). Photographs are project-assembled stock images with hand-authored annotations (not the official DeepFashion2 dataset).
- **`datasets/raw/cars/`**:
  - `images/`: **45** Stanford Cars subset images (`AUTO_0001`–`AUTO_0045`, `1993–2012` models).
  - `automotive_catalog.csv`, `ATTRIBUTION.md`, `LICENSE.txt`: Used strictly for non-commercial academic research.
  - **Timestamp Disclosure**: Car items use real model years parsed from filenames/catalog (`1993–2012`), with month and day deterministically seeded (`SEED = 42`).

## Processed Artifacts (`datasets/processed/`)
Generated idempotently by `ml/src/trendlens_ml/prepare_data.py` and `ml/run_pipeline.py`:
- `fashion_manifest.csv` / `cars_manifest.csv`
- `fashion_clip_embeddings.npy` (79 × 512) / `cars_clip_embeddings.npy` (45 × 512)
- `fashion_resnet_embeddings.npy` (79 × 2048) / `cars_resnet_embeddings.npy` (45 × 2048)
