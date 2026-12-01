"""API v1 router aggregation."""

from fastapi import APIRouter

from app.api.v1.domains import router as domains_router
from app.api.v1.health import router as health_router
from app.api.v1.trends import router as trends_router

api_v1_router = APIRouter(prefix="/api/v1")
api_v1_router.include_router(health_router)
api_v1_router.include_router(domains_router)
api_v1_router.include_router(trends_router)
