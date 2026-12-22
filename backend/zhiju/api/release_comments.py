from datetime import date, datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from zhiju.api.auth import require_same_origin
from zhiju.api.v14 import operator
from zhiju.auth_context import get_tenant_db
from zhiju.config import get_settings
from zhiju.models import Channel
from zhiju.models.release_comments import ReleaseComment, ReleaseCommentSettings
from zhiju.services.release_comments import BEIJING, _comment_body, release_time, scheduled_releases
from zhiju.services.youtube_channel_sync import _as_utc

router = APIRouter(prefix="/v3", tags=["release-comments"])


class AutomationUpdate(BaseModel):
    enabled: bool


@router.get("/release-comments")
def daily_releases(day: date | None = None, session: Session = Depends(get_tenant_db)):
    now = datetime.now(timezone.utc)
    selected = day or now.astimezone(BEIJING).date()
    settings = session.get(ReleaseCommentSettings, session.info["tenant_id"])
    rows = []
    for schedule, channel, drama, video, receipt in scheduled_releases(session, selected):
        due = release_time(schedule, video)
        if receipt and receipt.pinned_at:
            status = "pinned"
        elif receipt and receipt.comment_id:
            status = "needs_pin"
        elif receipt:
            status = "needs_check"
        elif not schedule.source_video_id:
            status = "no_video"
        elif due > now:
            status = "scheduled"
        elif video and (video.is_blocked or video.deleted_at):
            status = "video_blocked"
        elif not settings or not settings.enabled_since or due < _as_utc(settings.enabled_since):
            status = "manual"
        elif not _comment_body(session, schedule, channel, now):
            status = "no_comment"
        elif video and video.privacy_status == "private":
            status = "not_public"
        else:
            status = "awaiting_check"
        rows.append({
            "schedule_id": schedule.id, "channel_name": channel.operational_name or channel.original_name,
            "drama_title": drama.chinese_title, "video_id": schedule.source_video_id, "scheduled_at": due,
            "status": status, "comment_id": receipt.comment_id if receipt else None,
            "error": receipt.error if receipt else None,
        })
    pending = session.execute(
        select(ReleaseComment, Channel).join(Channel, Channel.id == ReleaseComment.channel_id)
        .where(ReleaseComment.comment_id.is_not(None), ReleaseComment.pinned_at.is_(None))
        .order_by(ReleaseComment.attempted_at)
    ).all()
    current_video_ids = {row["video_id"] for row in rows}
    older = [{"video_id": row.video_id, "channel_name": channel.operational_name or channel.original_name,
              "comment_id": row.comment_id, "scheduled_at": _as_utc(row.attempted_at), "status": "needs_pin"}
             for row, channel in pending if row.video_id not in current_video_ids]
    return {"day": selected, "enabled": bool(settings and settings.enabled_since),
            "available": get_settings().deployment == "cloud", "pending_pins": len(pending), "older_pending": older,
            "items": sorted(rows, key=lambda row: row["scheduled_at"])}


@router.get("/release-comments/pending")
def pending_reminders(session: Session = Depends(get_tenant_db)):
    total = session.scalar(select(func.count()).select_from(ReleaseComment).where(
        ReleaseComment.comment_id.is_not(None), ReleaseComment.pinned_at.is_(None),
    ))
    return {"pending_pins": total}


@router.put("/release-comments/settings", dependencies=[Depends(operator), Depends(require_same_origin)])
def update_automation(body: AutomationUpdate, session: Session = Depends(get_tenant_db)):
    if body.enabled and get_settings().deployment != "cloud":
        raise HTTPException(409, "请在智矩云端开启后台自动评论")
    tenant_id = session.info["tenant_id"]
    settings = session.get(ReleaseCommentSettings, tenant_id, with_for_update=True)
    if settings is None:
        settings = ReleaseCommentSettings(tenant_id=tenant_id)
        session.add(settings)
    if body.enabled and settings.enabled_since is None:
        settings.enabled_since = datetime.now(timezone.utc).replace(tzinfo=None)
    elif not body.enabled:
        settings.enabled_since = None
    session.commit()
    return {"enabled": bool(settings.enabled_since)}


@router.post("/release-comments/{video_id}/pinned", dependencies=[Depends(operator), Depends(require_same_origin)])
def mark_pinned(video_id: str, session: Session = Depends(get_tenant_db)):
    row = session.scalar(select(ReleaseComment).where(ReleaseComment.video_id == video_id))
    if row is None or not row.comment_id:
        raise HTTPException(404, "未找到已发送的评论")
    if row.pinned_at is None:
        row.pinned_at = datetime.now(timezone.utc).replace(tzinfo=None)
        session.commit()
    return {"pinned": True}
