"""Domain adapter protocol isolating Fashion & Automobile differences."""

from dataclasses import dataclass
from typing import Any, Protocol


@dataclass(frozen=True)
class FilterSpec:
    """Metadata filter exposed to the frontend for a given domain."""

    key: str
    label: str
    value_type: str = "string"


class DomainAdapter(Protocol):
    """Contract implemented by each domain adapter (e.g., fashion, automobiles)."""

    domain_id: str
    display_name: str

    def supported_filters(self) -> list[FilterSpec]:
        """Return filterable metadata fields for this domain."""
        ...

    def normalize_attributes(self, raw_record: dict[str, Any]) -> dict[str, Any]:
        """Extract and validate domain-specific attributes from a raw record."""
        ...
