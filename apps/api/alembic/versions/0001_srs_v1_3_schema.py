"""Initial SRS v1.3 5-table schema migration.

Revision ID: 0001_srs_v1_3_schema
Revises:
Create Date: 2026-12-01
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision: str = "0001_srs_v1_3_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "images",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("item_id", sa.Text(), nullable=False),
        sa.Column("domain", sa.Text(), nullable=False),
        sa.Column("path", sa.Text(), nullable=False),
        sa.Column("taken_on", sa.Date(), nullable=False),
        sa.Column("embed_index", sa.Integer(), nullable=False),
        sa.Column("title", sa.Text(), nullable=False),
        sa.Column("category", sa.Text(), nullable=True),
        sa.Column("style", sa.Text(), nullable=True),
        sa.Column(
            "metadata",
            sa.JSON().with_variant(postgresql.JSONB(astext_type=sa.Text()), "postgresql"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("item_id"),
    )
    op.create_index("idx_images_domain", "images", ["domain"], unique=False)

    op.create_table(
        "clusters",
        sa.Column("domain", sa.String(length=32), nullable=False),
        sa.Column("cluster_id", sa.Integer(), nullable=False),
        sa.Column("name", sa.Text(), nullable=False),
        sa.Column("exemplar_image_id", sa.Integer(), nullable=True),
        sa.Column("silhouette_score", sa.Float(), nullable=True),
        sa.ForeignKeyConstraint(["exemplar_image_id"], ["images.id"], ondelete="SET NULL"),
        sa.PrimaryKeyConstraint("domain", "cluster_id"),
    )

    op.create_table(
        "image_clusters",
        sa.Column("image_id", sa.Integer(), nullable=False),
        sa.Column("algo", sa.String(length=32), nullable=False),
        sa.Column("cluster_id", sa.Integer(), nullable=False),
        sa.ForeignKeyConstraint(["image_id"], ["images.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("image_id", "algo"),
    )

    op.create_table(
        "trends",
        sa.Column("domain", sa.String(length=32), nullable=False),
        sa.Column("cluster_id", sa.Integer(), nullable=False),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("share", sa.Float(), nullable=False),
        sa.Column("label", sa.Text(), nullable=False),
        sa.PrimaryKeyConstraint("domain", "cluster_id", "year"),
    )

    op.create_table(
        "forecasts",
        sa.Column("domain", sa.String(length=32), nullable=False),
        sa.Column("cluster_id", sa.Integer(), nullable=False),
        sa.Column("year", sa.Integer(), nullable=False),
        sa.Column("yhat", sa.Float(), nullable=False),
        sa.Column("lower", sa.Float(), nullable=False),
        sa.Column("upper", sa.Float(), nullable=False),
        sa.Column("holdout_mape", sa.Float(), nullable=False, server_default="0.0"),
        sa.Column("engine", sa.Text(), nullable=False, server_default="Prophet"),
        sa.PrimaryKeyConstraint("domain", "cluster_id", "year"),
    )


def downgrade() -> None:
    op.drop_table("forecasts")
    op.drop_table("trends")
    op.drop_table("image_clusters")
    op.drop_table("clusters")
    op.drop_index("idx_images_domain", table_name="images")
    op.drop_table("images")
