"""Unit tests for Fashion and Cars domain adapters and registry (SRS v1.3)."""

import pytest

from app.domains.cars.adapter import CarsAdapter
from app.domains.fashion.adapter import FashionAdapter
from app.domains.registry import DomainRegistry, get_domain_registry


def test_default_registry_contains_fashion_and_cars() -> None:
    """Default registry registers both SRS domains: cars and fashion."""
    registry = get_domain_registry()
    assert registry.list_domains() == ["cars", "fashion"]
    assert isinstance(registry.get("fashion"), FashionAdapter)
    assert isinstance(registry.get("cars"), CarsAdapter)


def test_unknown_domain_raises_key_error() -> None:
    """Requesting an unregistered domain raises KeyError."""
    registry = DomainRegistry()
    with pytest.raises(KeyError, match="Unknown domain"):
        registry.get("electronics")


def test_fashion_adapter_normalizes_attributes() -> None:
    """FashionAdapter normalizes casing, whitespace, and optional brand."""
    adapter = FashionAdapter()
    normalized = adapter.normalize_attributes(
        {"category": " Jackets ", "season": "Winter", "color": "Black", "gender": "Women"}
    )
    assert normalized == {
        "category": "jackets",
        "season": "winter",
        "color": "black",
        "gender": "women",
        "brand": None,
    }
    assert any(f.key == "category" for f in adapter.supported_filters())


def test_cars_adapter_normalizes_attributes() -> None:
    """CarsAdapter parses model_year and normalizes vehicle attributes."""
    adapter = CarsAdapter()
    normalized = adapter.normalize_attributes(
        {
            "body_type": " Sedan ",
            "make": "BMW",
            "model": "3 Series",
            "model_year": "2012",
        }
    )
    assert normalized == {
        "body_type": "sedan",
        "make": "bmw",
        "model": "3 Series",
        "model_year": 2012,
    }
    assert any(f.key == "body_type" or f.key == "category" for f in adapter.supported_filters())
