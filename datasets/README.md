# Datasets Directory

Raw and processed datasets are **gitignored** to keep the repository lightweight.

## Directory Layout
- `datasets/raw/fashion/` — Raw Fashion & Clothing images and metadata CSV/JSON
- `datasets/raw/automobiles/` — Raw Automobile images and metadata CSV/JSON
- `datasets/processed/` — Normalized manifests and precomputed CLIP embeddings (`.npy` / `.parquet`)

## Manifest Schema

Each domain manifest (CSV or JSON lines) is normalized by its corresponding `DomainAdapter` (`apps/api/app/domains/`):

### Common Required Fields
| Field | Type | Description |
| --- | --- | --- |
| `external_id` | `string` | Unique item identifier in source dataset |
| `title` | `string` | Human-readable item title |
| `image_path` | `string` | Relative path to image under `datasets/raw/<domain>/` |
| `observed_date` | `YYYY-MM-DD` | Observation or release date used for Prophet time-series aggregation |

### Domain-Specific Metadata Fields
- **Fashion (`FashionAdapter`)**: `category`, `season`, `color`, `gender`, `brand` (optional)
- **Automobiles (`AutomobileAdapter`)**: `body_style`, `make`, `model_year`, `powertrain`, `color`
