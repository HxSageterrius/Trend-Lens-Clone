"""Health check response schema."""

from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Response payload for GET /api/v1/health."""

    status: Literal["ok", "degraded"]
    service: str
    version: str
    environment: str
    database: Literal["connected", "unavailable"]
