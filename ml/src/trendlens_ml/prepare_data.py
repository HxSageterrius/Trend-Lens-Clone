"""Dataset ingestion and manifest preparation (SRS v1.3 Task 1 / FR-1.1, FR-1.2).

Validates every image file on disk, parses DeepFashion2-schema annotations for
fashion (79 images) and Stanford Cars subset metadata for cars (45 images),
assigns deterministic dates (SEED=42), and writes normalized manifests under
``datasets/processed/``.
"""

from __future__ import annotations

import csv
from dataclasses import asdict, dataclass
from datetime import date
import json
from pathlib import Path
import re
from typing import Any

import numpy as np

SEED = 42
SUPPORTED_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


@dataclass(frozen=True)
class CatalogRecord:
    """Normalized catalog item ready for embedding and PostgreSQL insertion."""

    item_id: str
    domain: str
    title: str
    image_path: str  # Workspace-relative POSIX path, e.g. datasets/raw/fashion/images/...
    taken_on: str  # ISO YYYY-MM-DD
    category: str
    style: str
    metadata_json: str


def _parse_year_from_filename(filename: str) -> int | None:
    match = re.search(r"(19\d{2}|20\d{2})", filename)
    return int(match.group(1)) if match else None


def _simulate_fashion_dates(count: int, seed: int = SEED) -> list[str]:
    """Deterministically simulate dates across 60 months (2021-01 to 2025-12)."""
    rng = np.random.RandomState(seed)
    dates: list[str] = []
    for i in range(count):
        month_idx = int((i * 60 // max(count, 1) + int(rng.randint(0, 3))) % 60)
        year = 2021 + (month_idx // 12)
        month = (month_idx % 12) + 1
        day = int(rng.randint(1, 29))
        dates.append(date(year, month, day).isoformat())
    return dates


def _simulate_car_dates(years: list[int], seed: int = SEED) -> list[str]:
    """Keep real model years (1993-2012) and deterministically simulate month/day."""
    rng = np.random.RandomState(seed)
    out: list[str] = []
    for yr in years:
        month = int(rng.randint(1, 13))
        day = int(rng.randint(1, 29))
        out.append(date(yr, month, day).isoformat())
    return out


def prepare_fashion_manifest(
    raw_dir: Path,
    processed_dir: Path,
    repo_root: Path,
) -> tuple[list[CatalogRecord], list[str]]:
    """Build normalized fashion manifest from raw images, CSV, and DeepFashion2 JSONs."""
    images_dir = raw_dir / "images"
    annotations_dir = raw_dir / "annotations"
    csv_path = raw_dir / "fashion_posts_metadata.csv"

    warnings: list[str] = []
    csv_by_filename: dict[str, dict[str, str]] = {}
    if csv_path.is_file():
        with csv_path.open("r", encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                fname = Path(row["file_path"]).name
                img_candidate = images_dir / fname
                if not img_candidate.is_file():
                    warnings.append(f"Missing image referenced by CSV: {fname}")
                    continue
                csv_by_filename[fname] = row

    discovered = sorted(
        p for p in images_dir.iterdir() if p.is_file() and p.suffix.lower() in SUPPORTED_EXTENSIONS
    )
    sim_dates = _simulate_fashion_dates(len(discovered), seed=SEED)
    records: list[CatalogRecord] = []

    for idx, img_path in enumerate(discovered):
        fname = img_path.name
        rel_path = img_path.relative_to(repo_root).as_posix()
        row = csv_by_filename.get(fname)

        if row is not None:
            item_id = row["item_id"].strip()
            title = row["title"].strip()
            category = row["category"].strip().lower()
            style = row["style"].strip()
            ann_name = Path(row.get("annotation_file", "")).name
            ann_path = annotations_dir / ann_name if ann_name else None
            ann_data: dict[str, Any] = {}
            if ann_path and ann_path.is_file():
                ann_data = json.loads(ann_path.read_text(encoding="utf-8"))
            meta = {
                "category_id": int(row["category_id"]) if row.get("category_id", "").isdigit() else None,
                "source": row.get("source", "").strip() or ann_data.get("source"),
                "pair_id": int(row["pair_id"]) if row.get("pair_id", "").isdigit() else ann_data.get("pair_id"),
                "pattern": row.get("pattern", "").strip(),
                "bounding_box": row.get("bounding_box", ""),
                "annotation_file": ann_name or None,
                "tags": row.get("tags", ""),
                "deepfashion2_schema": True,
            }
        else:
            # Parse FSH_0001_streetwear_shirt.jpg convention
            stem_parts = img_path.stem.split("_")
            if len(stem_parts) >= 4 and stem_parts[0] == "FSH":
                item_id = f"{stem_parts[0]}_{stem_parts[1]}"
                style = stem_parts[2].capitalize()
                category = " ".join(stem_parts[3:]).lower()
            else:
                item_id = f"FSH_AUTO_{idx + 1:04d}"
                style = "Fashion"
                category = "apparel"
            title = f"{style} {category.title()}"
            meta = {
                "source": "catalog",
                "deepfashion2_schema": False,
                "tags": f"#{style.lower()} #{category.replace(' ', '')}",
            }

        records.append(
            CatalogRecord(
                item_id=item_id,
                domain="fashion",
                title=title,
                image_path=rel_path,
                taken_on=sim_dates[idx],
                category=category,
                style=style,
                metadata_json=json.dumps(meta, ensure_ascii=False),
            )
        )

    processed_dir.mkdir(parents=True, exist_ok=True)
    _write_manifest_csv(processed_dir / "fashion_manifest.csv", records)
    return records, warnings


def prepare_cars_manifest(
    raw_dir: Path,
    processed_dir: Path,
    repo_root: Path,
) -> tuple[list[CatalogRecord], list[str]]:
    """Build normalized cars manifest from Stanford Cars subset images and CSV."""
    images_dir = raw_dir / "images"
    csv_path = raw_dir / "automotive_catalog.csv"

    warnings: list[str] = []
    csv_by_filename: dict[str, dict[str, str]] = {}
    if csv_path.is_file():
        with csv_path.open("r", encoding="utf-8", newline="") as f:
            for row in csv.DictReader(f):
                fname = Path(row["file_path"].replace("\\", "/")).name
                if not (images_dir / fname).is_file():
                    warnings.append(f"Missing car image referenced by CSV: {fname}")
                    continue
                csv_by_filename[fname] = row

    discovered = sorted(
        p for p in images_dir.iterdir() if p.is_file() and p.suffix.lower() in SUPPORTED_EXTENSIONS
    )
    years: list[int] = []
    for img_path in discovered:
        row = csv_by_filename.get(img_path.name)
        yr = None
        if row and row.get("model_year", "").isdigit():
            yr = int(row["model_year"])
        if yr is None:
            yr = _parse_year_from_filename(img_path.name) or 2012
        years.append(yr)

    sim_dates = _simulate_car_dates(years, seed=SEED)
    records: list[CatalogRecord] = []

    for idx, img_path in enumerate(discovered):
        fname = img_path.name
        rel_path = img_path.relative_to(repo_root).as_posix()
        row = csv_by_filename.get(fname)
        if row is not None:
            item_id = row["item_id"].strip()
            title = row["title"].strip()
            category = row["category"].strip().lower()
            style = row.get("style", category).strip().lower()
            make = row.get("make", "").strip()
            model = row.get("model", "").strip()
            model_year = years[idx]
            tags = row.get("tags", "")
        else:
            parts = img_path.stem.split("_")
            item_id = f"{parts[0]}_{parts[1]}" if len(parts) >= 2 else f"AUTO_{idx + 1:04d}"
            make = parts[2].capitalize() if len(parts) >= 3 else "Unknown"
            model_year = years[idx]
            category = "car"
            style = "car"
            model = " ".join(parts[3:-1]).title() if len(parts) > 4 else img_path.stem
            title = f"{make} {model} {model_year}".strip()
            tags = "#cars #stanfordcars"

        meta = {
            "make": make,
            "model": model,
            "model_year": model_year,
            "body_type": category,
            "tags": tags,
        }
        records.append(
            CatalogRecord(
                item_id=item_id,
                domain="cars",
                title=title,
                image_path=rel_path,
                taken_on=sim_dates[idx],
                category=category,
                style=style,
                metadata_json=json.dumps(meta, ensure_ascii=False),
            )
        )

    processed_dir.mkdir(parents=True, exist_ok=True)
    _write_manifest_csv(processed_dir / "cars_manifest.csv", records)
    return records, warnings


def _write_manifest_csv(path: Path, records: list[CatalogRecord]) -> None:
    fieldnames = [
        "item_id",
        "domain",
        "title",
        "image_path",
        "taken_on",
        "category",
        "style",
        "metadata_json",
    ]
    with path.open("w", encoding="utf-8", newline="") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for rec in records:
            writer.writerow(asdict(rec))


def prepare_all(repo_root: Path | None = None) -> dict[str, Any]:
    """Prepare both fashion (79) and cars (45) manifests and return summary stats."""
    root = repo_root or Path(__file__).resolve().parents[3]
    datasets_dir = root / "datasets"
    processed_dir = datasets_dir / "processed"

    fashion_records, fashion_warnings = prepare_fashion_manifest(
        datasets_dir / "raw" / "fashion", processed_dir, root
    )
    cars_records, cars_warnings = prepare_cars_manifest(
        datasets_dir / "raw" / "cars", processed_dir, root
    )
    return {
        "fashion_count": len(fashion_records),
        "cars_count": len(cars_records),
        "warnings": fashion_warnings + cars_warnings,
    }


if __name__ == "__main__":
    summary = prepare_all()
    print(json.dumps(summary, indent=2))
