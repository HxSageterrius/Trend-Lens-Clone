"""Health check endpoint (SRS Section 3.3)."""

from fastapi import APIRouter

from app.core.config import get_settings
from app.db.session import check_db_connection
from app.schemas.health import HealthResponse

router = APIRouter(tags=["health"])


@router.get("/health", response_model=HealthResponse, summary="Service and database health check")
async def health_check() -> HealthResponse:
    """Return service liveness, TRENDLENS_MODE, and PostgreSQL connectivity status."""
    settings = get_settings()
    if settings.trendlens_mode == "mock":
        # No database is required in mock mode, so an unavailable database
        # is expected here, not a degradation.
        return HealthResponse(
            status="ok",
            mode="mock",
            service=settings.app_name,
            version=settings.app_version,
            environment=settings.app_env,
            database="unavailable",
        )
    db_ok = await check_db_connection()
    return HealthResponse(
        status="ok" if db_ok else "degraded",
        mode=settings.trendlens_mode,
        service=settings.app_name,
        version=settings.app_version,
        environment=settings.app_env,
        database="connected" if db_ok else "unavailable",
    )
