"""Health check response schema (SRS Section 3.3)."""

from typing import Literal

from pydantic import BaseModel


class HealthResponse(BaseModel):
    """Response payload for GET /health and GET /api/v1/health."""

    status: Literal["ok", "degraded"]
    mode: Literal["live", "mock"]
    service: str
    version: str
    environment: str
    database: Literal["connected", "unavailable"]
