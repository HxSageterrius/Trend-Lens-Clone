"""Central domain registry (SRS v1.3: 'fashion' and 'cars')."""

from functools import lru_cache

from app.domains.base import DomainAdapter
from app.domains.cars.adapter import CarsAdapter
from app.domains.fashion.adapter import FashionAdapter


class DomainRegistry:
    """In-memory registry of active domain adapters."""

    def __init__(self) -> None:
        self._adapters: dict[str, DomainAdapter] = {}

    def register(self, adapter: DomainAdapter) -> None:
        """Register a domain adapter by its unique domain_id."""
        self._adapters[adapter.domain_id] = adapter

    def get(self, domain_id: str) -> DomainAdapter:
        """Retrieve a registered adapter or raise KeyError."""
        if domain_id not in self._adapters:
            raise KeyError(f"Unknown domain: {domain_id}")
        return self._adapters[domain_id]

    def list_domains(self) -> list[str]:
        """Return registered domain identifiers."""
        return sorted(self._adapters.keys())

    def all_adapters(self) -> list[DomainAdapter]:
        """Return all registered domain adapters sorted by domain_id."""
        return [self._adapters[k] for k in self.list_domains()]


@lru_cache
def get_domain_registry() -> DomainRegistry:
    """Create and cache the default domain registry with fashion and cars."""
    registry = DomainRegistry()
    registry.register(FashionAdapter())
    registry.register(CarsAdapter())
    return registry
