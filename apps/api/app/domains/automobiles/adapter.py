"""Automobiles domain adapter."""

from typing import Any

from app.domains.base import FilterSpec


class AutomobileAdapter:
    """Domain adapter for Automobile catalogs."""

    domain_id: str = "automobiles"
    display_name: str = "Automobiles"

    def supported_filters(self) -> list[FilterSpec]:
        """Return filterable metadata fields for automobile items."""
        return [
            FilterSpec(key="body_style", label="Body Style", value_type="string"),
            FilterSpec(key="make", label="Manufacturer", value_type="string"),
            FilterSpec(key="model_year", label="Model Year", value_type="number"),
            FilterSpec(key="powertrain", label="Powertrain", value_type="string"),
        ]

    def normalize_attributes(self, raw_record: dict[str, Any]) -> dict[str, Any]:
        """Normalize raw automobile metadata into a consistent dictionary."""
        raw_year = raw_record.get("model_year")
        model_year: int | None = None
        if raw_year is not None and str(raw_year).strip().isdigit():
            model_year = int(str(raw_year).strip())

        return {
            "body_style": str(raw_record.get("body_style", "unknown")).strip().lower(),
            "make": str(raw_record.get("make", "unknown")).strip().lower(),
            "model_year": model_year,
            "powertrain": str(raw_record.get("powertrain", "ice")).strip().lower(),
            "color": str(raw_record.get("color", "unknown")).strip().lower(),
        }
