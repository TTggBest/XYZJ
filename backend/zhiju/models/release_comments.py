from datetime import datetime

from sqlalchemy import DateTime, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from zhiju.models.base import Base, IdMixin, TenantOwnedMixin


class ReleaseCommentSettings(TenantOwnedMixin, Base):
    __tablename__ = "release_comment_settings"

    tenant_id: Mapped[str] = mapped_column(String(36), primary_key=True)
    enabled_since: Mapped[datetime | None] = mapped_column(DateTime)


class ReleaseComment(TenantOwnedMixin, IdMixin, Base):
    __tablename__ = "release_comments"
    __table_args__ = (UniqueConstraint("tenant_id", "video_id"),)

    tenant_id: Mapped[str] = mapped_column(String(36), nullable=False)
    video_id: Mapped[str] = mapped_column(String(32))
    channel_id: Mapped[str] = mapped_column(String(36))
    body: Mapped[str] = mapped_column(Text)
    attempted_at: Mapped[datetime] = mapped_column(DateTime)
    comment_id: Mapped[str | None] = mapped_column(String(255))
    pinned_at: Mapped[datetime | None] = mapped_column(DateTime)
    error: Mapped[str | None] = mapped_column(String(255))
