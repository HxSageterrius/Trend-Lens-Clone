"""SRS v1.3 PostgreSQL ORM models matching the 5 tables in apps/api/schema.sql."""

from datetime import date
from typing import Any

from sqlalchemy import JSON, Date, Float, ForeignKey, Integer, String, Text
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class ImageRecord(Base):
    """Catalog image record (`images` table)."""

    __tablename__ = "images"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    item_id: Mapped[str] = mapped_column(Text, nullable=False, unique=True)
    domain: Mapped[str] = mapped_column(Text, nullable=False, index=True)
    path: Mapped[str] = mapped_column(Text, nullable=False)
    taken_on: Mapped[date] = mapped_column(Date, nullable=False)
    embed_index: Mapped[int] = mapped_column(Integer, nullable=False)
    title: Mapped[str] = mapped_column(Text, nullable=False)
    category: Mapped[str | None] = mapped_column(Text, nullable=True)
    style: Mapped[str | None] = mapped_column(Text, nullable=True)
    metadata_json: Mapped[dict[str, Any]] = mapped_column(
        "metadata", JSON().with_variant(JSONB(), "postgresql"), default=dict, nullable=False
    )


class ClusterRecord(Base):
    """K-Means visual cluster summary (`clusters` table)."""

    __tablename__ = "clusters"

    domain: Mapped[str] = mapped_column(String(32), primary_key=True)
    cluster_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(Text, nullable=False)
    exemplar_image_id: Mapped[int | None] = mapped_column(
        ForeignKey("images.id", ondelete="SET NULL"), nullable=True
    )
    silhouette_score: Mapped[float | None] = mapped_column(Float, nullable=True)


class ImageClusterRecord(Base):
    """Per-image clustering assignment (`image_clusters` table)."""

    __tablename__ = "image_clusters"

    image_id: Mapped[int] = mapped_column(
        ForeignKey("images.id", ondelete="CASCADE"), primary_key=True
    )
    algo: Mapped[str] = mapped_column(String(32), primary_key=True)  # 'kmeans' | 'dbscan'
    cluster_id: Mapped[int] = mapped_column(Integer, nullable=False)  # -1 = DBSCAN noise


class TrendRecord(Base):
    """Yearly cluster share and trajectory label (`trends` table)."""

    __tablename__ = "trends"

    domain: Mapped[str] = mapped_column(String(32), primary_key=True)
    cluster_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    year: Mapped[int] = mapped_column(Integer, primary_key=True)
    share: Mapped[float] = mapped_column(Float, nullable=False)
    label: Mapped[str] = mapped_column(Text, nullable=False)


class ForecastRecord(Base):
    """Yearly Prophet forecast row with 80% interval and holdout MAPE/WAPE (`forecasts` table)."""

    __tablename__ = "forecasts"

    domain: Mapped[str] = mapped_column(String(32), primary_key=True)
    cluster_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    year: Mapped[int] = mapped_column(Integer, primary_key=True)
    yhat: Mapped[float] = mapped_column(Float, nullable=False)
    lower: Mapped[float] = mapped_column(Float, nullable=False)
    upper: Mapped[float] = mapped_column(Float, nullable=False)
    # Plain 6-month holdout MAPE (FR-5.4); NULL when no holdout month has a
    # non-zero actual share. Weighted holdout error (WAPE) alongside it.
    holdout_mape: Mapped[float | None] = mapped_column(Float, nullable=True)
    holdout_wape: Mapped[float | None] = mapped_column(Float, nullable=True)
    engine: Mapped[str] = mapped_column(Text, default="Prophet", nullable=False)
