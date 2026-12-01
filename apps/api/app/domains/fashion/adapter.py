"""Fashion & Clothing domain adapter."""

from typing import Any

from app.domains.base import FilterSpec


class FashionAdapter:
    """Domain adapter for Fashion & Clothing catalogs."""

    domain_id: str = "fashion"
    display_name: str = "Fashion & Clothing"

    def supported_filters(self) -> list[FilterSpec]:
        """Return filterable metadata fields for fashion items."""
        return [
            FilterSpec(key="category", label="Garment Category", value_type="string"),
            FilterSpec(key="season", label="Season", value_type="string"),
            FilterSpec(key="color", label="Primary Color", value_type="string"),
            FilterSpec(key="gender", label="Target Group", value_type="string"),
        ]

    def normalize_attributes(self, raw_record: dict[str, Any]) -> dict[str, Any]:
        """Normalize raw fashion metadata into a consistent dictionary."""
        return {
            "category": str(raw_record.get("category", "uncategorized")).strip().lower(),
            "season": str(raw_record.get("season", "all-season")).strip().lower(),
            "color": str(raw_record.get("color", "unknown")).strip().lower(),
            "gender": str(raw_record.get("gender", "unisex")).strip().lower(),
            "brand": str(raw_record.get("brand", "")).strip() or None,
        }
