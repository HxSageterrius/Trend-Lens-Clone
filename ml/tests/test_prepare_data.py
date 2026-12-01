"""Tests for SRS Task 1 dataset preparation and manifests."""

import csv
from pathlib import Path

from trendlens_ml.prepare_data import prepare_all


def test_prepare_all_produces_79_fashion_and_45_cars() -> None:
    """Verify real 79 fashion + 45 car manifests are built with unique IDs and valid paths."""
    repo_root = Path(__file__).resolve().parents[2]
    summary = prepare_all(repo_root)

    assert summary["fashion_count"] == 79
    assert summary["cars_count"] == 45
    assert summary["warnings"] == []

    fashion_rows = list(
        csv.DictReader((repo_root / "datasets" / "processed" / "fashion_manifest.csv").open(encoding="utf-8"))
    )
    cars_rows = list(
        csv.DictReader((repo_root / "datasets" / "processed" / "cars_manifest.csv").open(encoding="utf-8"))
    )
    assert len({r["item_id"] for r in fashion_rows}) == 79
    assert len({r["item_id"] for r in cars_rows}) == 45
    assert all((repo_root / r["image_path"]).is_file() for r in fashion_rows + cars_rows)
