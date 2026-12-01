"""Unit tests for Fashion and Automobile domain adapters and registry."""

import pytest

from app.domains.automobiles.adapter import AutomobileAdapter
from app.domains.fashion.adapter import FashionAdapter
from app.domains.registry import DomainRegistry, get_domain_registry


def test_default_registry_contains_both_domains() -> None:
    """Default registry registers both fashion and automobiles."""
    registry = get_domain_registry()
    assert registry.list_domains() == ["automobiles", "fashion"]
    assert isinstance(registry.get("fashion"), FashionAdapter)
    assert isinstance(registry.get("automobiles"), AutomobileAdapter)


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


def test_automobile_adapter_normalizes_attributes() -> None:
    """AutomobileAdapter parses model_year and normalizes vehicle attributes."""
    adapter = AutomobileAdapter()
    normalized = adapter.normalize_attributes(
        {
            "body_style": " SUV ",
            "make": "Toyota",
            "model_year": "2025",
            "powertrain": "Hybrid",
            "color": "Silver",
        }
    )
    assert normalized == {
        "body_style": "suv",
        "make": "toyota",
        "model_year": 2025,
        "powertrain": "hybrid",
        "color": "silver",
    }
    assert any(f.key == "body_style" for f in adapter.supported_filters())
