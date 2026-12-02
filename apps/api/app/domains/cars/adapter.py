"""Cars domain adapter (SRS v1.3: domain_id = 'cars')."""

from typing import Any

from app.domains.base import FilterSpec


class CarsAdapter:
    """Domain adapter for the Stanford Cars subset catalog."""

    domain_id: str = "cars"
    display_name: str = "Cars"

    def supported_filters(self) -> list[FilterSpec]:
        """Return filterable metadata fields for car items."""
        return [
            FilterSpec(key="category", label="Body Type", value_type="string"),
            FilterSpec(key="make", label="Make", value_type="string"),
            FilterSpec(key="model_year", label="Model Year", value_type="number"),
        ]

    def normalize_attributes(self, raw_record: dict[str, Any]) -> dict[str, Any]:
        """Normalize raw car metadata into a consistent dictionary."""
        raw_year = raw_record.get("model_year")
        model_year: int | None = None
        if raw_year is not None and str(raw_year).strip().isdigit():
            model_year = int(str(raw_year).strip())

        return {
            "body_type": str(
                raw_record.get("body_type") or raw_record.get("category") or "unknown"
            )
            .strip()
            .lower(),
            "make": str(raw_record.get("make", "unknown")).strip().lower(),
            "model": str(raw_record.get("model", "")).strip(),
            "model_year": model_year,
        }
