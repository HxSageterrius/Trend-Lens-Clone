"""Domain-agnostic trend discovery, visual search, and forecasting endpoints."""

from fastapi import APIRouter, Depends, File, Query, UploadFile
import numpy as np
from numpy.typing import NDArray
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models import VisualItem
from app.db.seed_data import get_seed_embeddings
from app.db.session import get_db_session
from app.schemas.trends import (
    ClusterOut,
    ClustersResponse,
    ForecastPointOut,
    ForecastResponse,
    ItemsResponse,
    OutliersResponse,
    SearchMatchOut,
    SearchResponse,
    SearchUrlRequest,
    VisualItemOut,
)
from app.services.trend_service import (
    extract_query_embedding_from_bytes,
    fetch_image_bytes_from_url,
    get_cluster_forecasts,
    list_domain_clusters,
    list_domain_items,
    list_domain_outliers,
    rank_items_by_embedding,
    resolve_domain_adapter,
    validate_image_upload,
)

router = APIRouter(prefix="/{domain}", tags=["trends"])


async def load_domain_candidates(
    session: AsyncSession, domain: str
) -> tuple[list[VisualItem], NDArray[np.float32]]:
    """Load catalog items and deterministic embeddings for similarity search."""
    items = await list_domain_items(session, domain=domain, limit=200, offset=0)
    return items, get_seed_embeddings(items)


def _build_search_response(
    domain: str,
    image_bytes: bytes,
    items: list[VisualItem],
    embeddings: NDArray[np.float32],
    top_k: int,
) -> SearchResponse:
    if not items or embeddings.shape[0] == 0:
        return SearchResponse(domain=domain, top_k=top_k, matches=[])

    query_embedding = extract_query_embedding_from_bytes(image_bytes)
    ranked = rank_items_by_embedding(query_embedding, embeddings, items, top_k=top_k)
    matches = [
        SearchMatchOut(item=VisualItemOut.model_validate(item), score=score)
        for item, score in ranked
    ]
    return SearchResponse(domain=domain, top_k=top_k, matches=matches)


@router.post("/search", response_model=SearchResponse, summary="Visual similarity search")
async def search_similar(
    domain: str,
    file: UploadFile = File(...),
    top_k: int = Query(default=10, ge=1, le=50),
    session: AsyncSession = Depends(get_db_session),
) -> SearchResponse:
    """Upload a reference image and retrieve top-k visually similar items in the domain."""
    resolve_domain_adapter(domain)
    settings = get_settings()
    image_bytes = await validate_image_upload(file, settings.max_upload_size_mb)
    items, embeddings = await load_domain_candidates(session, domain)
    return _build_search_response(domain, image_bytes, items, embeddings, top_k)


@router.post(
    "/search-url",
    response_model=SearchResponse,
    summary="Visual similarity search from image URL",
)
async def search_similar_by_url(
    domain: str,
    payload: SearchUrlRequest,
    session: AsyncSession = Depends(get_db_session),
) -> SearchResponse:
    """Fetch a remote image URL server-side and rank visually similar items."""
    resolve_domain_adapter(domain)
    settings = get_settings()
    image_bytes = fetch_image_bytes_from_url(payload.image_url, settings.max_upload_size_mb)
    items, embeddings = await load_domain_candidates(session, domain)
    return _build_search_response(domain, image_bytes, items, embeddings, payload.top_k)


@router.get("/items", response_model=ItemsResponse, summary="List visual catalog items")
async def get_items(
    domain: str,
    q: str | None = Query(default=None),
    attr_key: str | None = Query(default=None),
    attr_val: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
) -> ItemsResponse:
    """List catalog items for the specified domain with optional search and attribute filters."""
    resolve_domain_adapter(domain)
    items = await list_domain_items(
        session,
        domain=domain,
        q=q,
        attr_key=attr_key,
        attr_val=attr_val,
        limit=limit,
        offset=offset,
    )
    return ItemsResponse(
        domain=domain,
        items=[VisualItemOut.model_validate(item) for item in items],
    )


@router.get("/clusters", response_model=ClustersResponse, summary="List visual clusters")
async def get_clusters(
    domain: str,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
) -> ClustersResponse:
    """List K-Means visual clusters for the specified domain."""
    resolve_domain_adapter(domain)
    clusters = await list_domain_clusters(session, domain, limit=limit, offset=offset)
    return ClustersResponse(
        domain=domain,
        clusters=[ClusterOut.model_validate(c) for c in clusters],
    )


@router.get("/outliers", response_model=OutliersResponse, summary="List visual outliers")
async def get_outliers(
    domain: str,
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
) -> OutliersResponse:
    """List DBSCAN-flagged emerging or anomalous visual items for the domain."""
    resolve_domain_adapter(domain)
    outliers = await list_domain_outliers(session, domain, limit=limit, offset=offset)
    return OutliersResponse(
        domain=domain,
        outliers=[VisualItemOut.model_validate(item) for item in outliers],
    )


@router.get(
    "/forecasts/{cluster_id}",
    response_model=ForecastResponse,
    summary="Get cluster trend forecast",
)
async def get_forecast(
    domain: str,
    cluster_id: int,
    session: AsyncSession = Depends(get_db_session),
) -> ForecastResponse:
    """Return historical series and Prophet forecast for a visual cluster."""
    resolve_domain_adapter(domain)
    points = await get_cluster_forecasts(session, domain, cluster_id)
    return ForecastResponse(
        domain=domain,
        cluster_id=cluster_id,
        points=[ForecastPointOut.model_validate(pt) for pt in points],
    )
