"""Pydantic v2 schemas for TrendLens 2.0 REST API v1."""

from datetime import date
from typing import Any

from pydantic import BaseModel, ConfigDict, Field


class FilterSpecOut(BaseModel):
    """Metadata filter specification exposed by a domain adapter."""

    key: str
    label: str
    value_type: str


class DomainInfoOut(BaseModel):
    """Registered domain metadata."""

    domain_id: str
    display_name: str
    filters: list[FilterSpecOut]


class DomainsResponse(BaseModel):
    """Response payload for GET /api/v1/domains."""

    domains: list[DomainInfoOut]


class VisualItemOut(BaseModel):
    """Serialized visual catalog item."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    domain: str
    external_id: str
    title: str
    image_path: str
    observed_date: date | None = None
    cluster_id: int | None = None
    is_outlier: bool
    attributes: dict[str, Any] = Field(default_factory=dict)


class SearchMatchOut(BaseModel):
    """Visual similarity search match with Cosine score."""

    item: VisualItemOut
    score: float


class SearchResponse(BaseModel):
    """Response payload for POST /api/v1/{domain}/search."""

    domain: str
    top_k: int
    matches: list[SearchMatchOut]


class ClusterOut(BaseModel):
    """Serialized visual cluster."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    domain: str
    cluster_index: int
    label: str
    item_count: int


class ClustersResponse(BaseModel):
    """Response payload for GET /api/v1/{domain}/clusters."""

    domain: str
    clusters: list[ClusterOut]


class OutliersResponse(BaseModel):
    """Response payload for GET /api/v1/{domain}/outliers."""

    domain: str
    outliers: list[VisualItemOut]


class ItemsResponse(BaseModel):
    """Response payload for GET /api/v1/{domain}/items."""

    domain: str
    items: list[VisualItemOut]


class SearchUrlRequest(BaseModel):
    """Request payload for POST /api/v1/{domain}/search-url."""

    image_url: str = Field(min_length=8, max_length=2048)
    top_k: int = Field(default=6, ge=1, le=50)


class ForecastPointOut(BaseModel):
    """Single historical or Prophet-forecasted trend point."""

    model_config = ConfigDict(from_attributes=True)

    ds: date
    actual_y: float | None = None
    yhat: float
    yhat_lower: float
    yhat_upper: float
    is_forecast: bool


class ForecastResponse(BaseModel):
    """Response payload for GET /api/v1/{domain}/forecasts/{cluster_id}."""

    domain: str
    cluster_id: int
    points: list[ForecastPointOut]
