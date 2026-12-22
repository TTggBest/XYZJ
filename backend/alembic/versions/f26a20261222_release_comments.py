"""Persist release-comment automation and receipts."""

import sqlalchemy as sa
from alembic import op

revision = "f26a20261222"
down_revision = "f25a20261220"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "release_comment_settings",
        sa.Column("tenant_id", sa.String(36), sa.ForeignKey("tenants.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("enabled_since", sa.DateTime()),
    )
    op.create_table(
        "release_comments",
        sa.Column("id", sa.String(36), primary_key=True),
        sa.Column("tenant_id", sa.String(36), sa.ForeignKey("tenants.id", ondelete="CASCADE"), nullable=False),
        sa.Column("video_id", sa.String(32), nullable=False),
        sa.Column("channel_id", sa.String(36), nullable=False),
        sa.Column("body", sa.Text(), nullable=False),
        sa.Column("attempted_at", sa.DateTime(), nullable=False),
        sa.Column("comment_id", sa.String(255)),
        sa.Column("pinned_at", sa.DateTime()),
        sa.Column("error", sa.String(255)),
        sa.UniqueConstraint("tenant_id", "video_id"),
    )


def downgrade() -> None:
    op.drop_table("release_comments")
    op.drop_table("release_comment_settings")
