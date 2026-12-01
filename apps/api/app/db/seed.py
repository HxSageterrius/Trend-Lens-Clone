"""Idempotent PostgreSQL seeder CLI for TrendLens 2.0."""

import asyncio

from sqlalchemy import select

from app.db.seed_data import get_seed_clusters, get_seed_forecasts, get_seed_items
from app.db.session import AsyncSessionLocal
from app.db.models import VisualCluster


async def seed_database() -> None:
    """Insert curated Fashion and Automobile seed records if clusters are empty."""
    async with AsyncSessionLocal() as session:
        existing = (await session.execute(select(VisualCluster.id).limit(1))).scalar_one_or_none()
        if existing is not None:
            print("Database already seeded; skipping.")
            return

        session.add_all(get_seed_clusters())
        await session.flush()
        session.add_all(get_seed_items())
        await session.flush()
        session.add_all(get_seed_forecasts())
        await session.commit()
        print("Seeded TrendLens 2.0 PostgreSQL database successfully.")


if __name__ == "__main__":
    asyncio.run(seed_database())
