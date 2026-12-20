"""Configure an optional launch playlist per channel."""

from alembic import op
import sqlalchemy as sa

revision = "f25a20261220"
down_revision = "f24a20261115"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("channels", sa.Column("launch_playlist_id", sa.String(36), nullable=True,
                                        comment="起号期固定播放列表"))


def downgrade() -> None:
    op.drop_column("channels", "launch_playlist_id")
