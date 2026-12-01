"""Core domain-agnostic PostgreSQL ORM models."""

from datetime import date, datetime
from typing import Any

from sqlalchemy import JSON, Boolean, Date, DateTime, Float, ForeignKey, Integer, String, func
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base


class VisualCluster(Base):
    """Represents a K-Means visual cluster within a specific domain."""

    __tablename__ = "visual_clusters"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    domain: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    cluster_index: Mapped[int] = mapped_column(Integer, nullable=False)
    label: Mapped[str] = mapped_column(String(120), nullable=False)
    item_count: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    items: Mapped[list["VisualItem"]] = relationship(back_populates="cluster")
    forecasts: Mapped[list["TrendForecast"]] = relationship(back_populates="cluster")


class VisualItem(Base):
    """Represents an ingested visual catalog item (Fashion or Automobile)."""

    __tablename__ = "visual_items"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    domain: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    external_id: Mapped[str] = mapped_column(String(128), nullable=False, index=True)
    title: Mapped[str] = mapped_column(String(255), nullable=False)
    image_path: Mapped[str] = mapped_column(String(512), nullable=False)
    observed_date: Mapped[date | None] = mapped_column(Date, nullable=True, index=True)
    cluster_id: Mapped[int | None] = mapped_column(
        ForeignKey("visual_clusters.id", ondelete="SET NULL"), nullable=True, index=True
    )
    is_outlier: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False, index=True)
    attributes: Mapped[dict[str, Any]] = mapped_column(JSON, default=dict, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), nullable=False
    )

    cluster: Mapped[VisualCluster | None] = relationship(back_populates="items")


class TrendForecast(Base):
    """Stores historical and Prophet-forecasted trend points per cluster."""

    __tablename__ = "trend_forecasts"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    domain: Mapped[str] = mapped_column(String(50), nullable=False, index=True)
    cluster_id: Mapped[int] = mapped_column(
        ForeignKey("visual_clusters.id", ondelete="CASCADE"), nullable=False, index=True
    )
    ds: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    actual_y: Mapped[float | None] = mapped_column(Float, nullable=True)
    yhat: Mapped[float] = mapped_column(Float, nullable=False)
    yhat_lower: Mapped[float] = mapped_column(Float, nullable=False)
    yhat_upper: Mapped[float] = mapped_column(Float, nullable=False)
    is_forecast: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)

    cluster: Mapped[VisualCluster] = relationship(back_populates="forecasts")
