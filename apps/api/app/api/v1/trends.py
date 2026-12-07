"""SRS v1.3 Section 3.3 REST endpoints (/trends, /forecast, /similarity, /images, /catalog)."""

from fastapi import APIRouter, Depends, File, Query, UploadFile
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.session import get_db_session
from app.schemas.trends import (
    AssistantRequest,
    AssistantResponse,
    CatalogResponse,
    ForecastResponse,
    SimilarityResponse,
    TrendsResponse,
)
from app.services.mock_service import (
    get_mock_catalog_items,
    get_mock_trends_summary,
    mock_unavailable,
    resolve_mock_image_disk_path,
)
from app.services.trend_service import (
    ask_gemini_assistant,
    get_catalog_items,
    get_cluster_forecast_detail,
    get_trends_summary,
    resolve_image_disk_path,
    search_similar_clusters,
    validate_image_upload,
)

router = APIRouter(tags=["srs-api"])


@router.get("/trends", response_model=TrendsResponse, summary="Clusters with yearly shares and labels")
async def get_trends(
    domain: str = Query(..., description="Target domain: 'fashion' or 'cars'"),
    session: AsyncSession = Depends(get_db_session),
) -> TrendsResponse:
    """Return clusters with yearly shares, trajectory labels, and DBSCAN noise summary."""
    settings = get_settings()
    if settings.trendlens_mode == "mock":
        # No database session is used on this path (SRS Section 3.3 mock mode).
        return get_mock_trends_summary(domain, settings)
    return await get_trends_summary(session, domain, settings)


@router.get("/forecast", response_model=ForecastResponse, summary="Monthly history and Prophet forecast")
async def get_forecast(
    domain: str = Query(..., description="Target domain: 'fashion' or 'cars'"),
    cluster_id: int = Query(..., ge=0, description="Target K-Means cluster_id"),
    session: AsyncSession = Depends(get_db_session),
) -> ForecastResponse:
    """Return monthly history, yearly 2026-2028 Prophet forecast (80% interval), and holdout MAPE."""
    settings = get_settings()
    if settings.trendlens_mode == "mock":
        # Monthly history lives only in PostgreSQL; the committed summaries
        # hold yearly forecasts but no monthly history, so a partial forecast
        # would be misleading — report it as unavailable instead (FR-6.2).
        mock_unavailable("Live forecasts")
    return await get_cluster_forecast_detail(session, domain, cluster_id)


@router.post(
    "/similarity",
    response_model=SimilarityResponse,
    summary="Top-3 visually similar clusters",
)
async def post_similarity(
    domain: str = Query(..., description="Target domain: 'fashion' or 'cars'"),
    file: UploadFile = File(...),
    session: AsyncSession = Depends(get_db_session),
) -> SimilarityResponse:
    """Embed uploaded image (<= 5 MB) with CLIP ViT-B/32 and return Top-3 similar clusters."""
    settings = get_settings()
    if settings.trendlens_mode == "mock":
        # Similarity needs the live CLIP index and cluster assignments in PostgreSQL.
        mock_unavailable("Similarity search")
    image_bytes = await validate_image_upload(file, settings.max_upload_size_mb)
    return await search_similar_clusters(session, domain, image_bytes, settings)


@router.get("/images/{image_id}", summary="Serve catalog image by database ID")
async def get_image(
    image_id: int,
    session: AsyncSession = Depends(get_db_session),
) -> FileResponse:
    """Serve stored catalogue image file from disk by its PostgreSQL `images.id`."""
    settings = get_settings()
    if settings.trendlens_mode == "mock":
        disk_path = resolve_mock_image_disk_path(image_id, settings)
        return FileResponse(path=disk_path)
    disk_path = await resolve_image_disk_path(session, image_id)
    return FileResponse(path=disk_path)


@router.get("/catalog", response_model=CatalogResponse, summary="Paginated catalog items")
async def get_catalog(
    domain: str = Query(..., description="Target domain: 'fashion' or 'cars'"),
    cluster_id: int | None = Query(default=None, description="Optional K-Means cluster filter"),
    q: str | None = Query(default=None, description="Optional search text filter"),
    outlier: bool | None = Query(default=None, description="Filter by DBSCAN outlier flag"),
    limit: int = Query(default=24, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    session: AsyncSession = Depends(get_db_session),
) -> CatalogResponse:
    """Return paginated catalogue items (`limit` 1-100) filterable by domain and cluster."""
    settings = get_settings()
    if settings.trendlens_mode == "mock":
        # No database session is used on this path (SRS Section 3.3 mock mode).
        return get_mock_catalog_items(
            domain,
            settings,
            cluster_id=cluster_id,
            q=q,
            outlier=outlier,
            limit=limit,
            offset=offset,
        )
    return await get_catalog_items(
        session,
        domain=domain,
        cluster_id=cluster_id,
        q=q,
        outlier=outlier,
        limit=limit,
        offset=offset,
    )


@router.post(
    "/assistant",
    response_model=AssistantResponse,
    summary="Grounded Gemini AI Assistant",
)
async def post_assistant(
    payload: AssistantRequest,
    session: AsyncSession = Depends(get_db_session),
) -> AssistantResponse:
    """Answer questions about live clusters and forecasts via Gemini Interactions API."""
    settings = get_settings()
    if settings.trendlens_mode == "mock":
        # The assistant is grounded in live PostgreSQL data; there is no
        # live data to ground on in mock mode.
        mock_unavailable("Gemini AI Assistant")
    return await ask_gemini_assistant(session, payload, settings)
