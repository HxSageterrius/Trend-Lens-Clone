"""FastAPI application factory for TrendLens 2.0 (SRS v1.3)."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.router import api_v1_router, srs_root_router
from app.core.config import get_settings


def create_app() -> FastAPI:
    """Create and configure the FastAPI application."""
    settings = get_settings()

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        openapi_url="/openapi.json",
        docs_url="/docs",
    )

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.allowed_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Mount SRS Section 3.3 root routes (/health, /trends, /forecast, /similarity, /images/{id}, /catalog)
    # and /api/v1 versioned aliases.
    app.include_router(srs_root_router)
    app.include_router(api_v1_router)
    return app


app = create_app()
