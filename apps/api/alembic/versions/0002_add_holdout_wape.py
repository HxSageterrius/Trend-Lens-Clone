"""Add holdout_wape to forecasts; make holdout_mape nullable.

Revision ID: 0002_add_holdout_wape
Revises: 0001_srs_v1_3_schema
Create Date: 2026-12-07

The pipeline used to store a weighted error (WAPE) in the `holdout_mape`
column. The fix stores both metrics under their correct labels: plain
6-month holdout MAPE in `holdout_mape` and WAPE in `holdout_wape`. Either
is NULL when the holdout slice cannot define it (e.g. all-zero actual
shares), so `holdout_mape` loses its NOT NULL constraint.
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0002_add_holdout_wape"
down_revision: Union[str, None] = "0001_srs_v1_3_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.add_column("forecasts", sa.Column("holdout_wape", sa.Float(), nullable=True))
    op.alter_column("forecasts", "holdout_mape", nullable=True)


def downgrade() -> None:
    op.alter_column("forecasts", "holdout_mape", nullable=False, server_default="0.0")
    op.drop_column("forecasts", "holdout_wape")
