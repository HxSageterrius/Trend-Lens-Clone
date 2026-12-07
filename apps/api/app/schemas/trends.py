"""Pydantic v2 schemas for TrendLens 2.0 REST API (SRS v1.3 Section 3.3)."""

from datetime import date
from typing import Any

from pydantic import BaseModel, Field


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
    """Response payload for GET /domains."""

    domains: list[DomainInfoOut]


class CatalogItemOut(BaseModel):
    """Serialized catalog item (`images` + cluster/DBSCAN assignments)."""

    id: int
    item_id: str
    domain: str
    path: str
    image_url: str
    taken_on: date
    embed_index: int
    title: str
    category: str | None = None
    style: str | None = None
    cluster_id: int | None = None
    dbscan_cluster_id: int | None = None
    is_outlier: bool = False
    metadata: dict[str, Any] = Field(default_factory=dict)


class CatalogResponse(BaseModel):
    """Paginated response payload for GET /catalog."""

    domain: str
    mode: str = "live"
    total: int
    limit: int
    offset: int
    items: list[CatalogItemOut]


class YearlyShareOut(BaseModel):
    """Yearly historical share entry for a cluster."""

    year: int
    share: float
    label: str


class ClusterTrendOut(BaseModel):
    """Cluster summary with yearly trend shares and trajectory label."""

    cluster_id: int
    name: str
    item_count: int
    exemplar_image_id: int | None = None
    exemplar_url: str | None = None
    silhouette_score: float | None = None
    trajectory: str
    yearly_shares: list[YearlyShareOut] = Field(default_factory=list)


class TrendsResponse(BaseModel):
    """Response payload for GET /trends?domain=."""

    domain: str
    mode: str
    total_images: int
    dbscan_noise_count: int
    provenance_note: str
    clusters: list[ClusterTrendOut]


class MonthlyHistoryPointOut(BaseModel):
    """Monthly observed cluster share (%)."""

    ds: date
    share: float


class YearlyForecastPointOut(BaseModel):
    """Yearly Prophet forecast (2026-2028) with 80% interval."""

    year: int
    yhat: float
    lower: float
    upper: float


class ForecastResponse(BaseModel):
    """Response payload for GET /forecast?domain=&cluster_id=."""

    domain: str
    cluster_id: int
    cluster_name: str
    engine: str
    interval_level: str = "80%"
    # Plain 6-month holdout MAPE (FR-5.4); null when no holdout month has a
    # non-zero actual share. Weighted holdout error (WAPE) alongside it.
    holdout_mape: float | None
    holdout_wape: float | None = None
    trajectory: str
    history: list[MonthlyHistoryPointOut]
    forecasts: list[YearlyForecastPointOut]


class SimilarityClusterMatchOut(BaseModel):
    """Top-3 cluster match returned by POST /similarity (SRS FR-4.1)."""

    cluster_id: int
    name: str
    similarity: float
    item_count: int
    exemplar_image_id: int | None = None
    exemplar_url: str | None = None


class SimilarityResponse(BaseModel):
    """Response payload for POST /similarity?domain=."""

    domain: str
    top_k: int = 3
    matches: list[SimilarityClusterMatchOut]


class AssistantRequest(BaseModel):
    """Grounded chat request routed to the Gemini Interactions API."""

    domain: str = Field(..., description="Active domain: 'fashion' or 'cars'")
    question: str = Field(..., min_length=1, max_length=2000)
    cluster_id: int | None = Field(default=None, ge=0)
    previous_interaction_id: str | None = Field(default=None, max_length=256)


class AssistantResponse(BaseModel):
    """Response payload for POST /assistant powered by Gemini Interactions API."""

    domain: str
    model: str
    answer: str
    interaction_id: str
    grounded_clusters: int
    grounded_images: int
    recommended_route: str | None = None
