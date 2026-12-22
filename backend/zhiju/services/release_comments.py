import asyncio
import logging
from datetime import datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from zhiju.config import get_settings
from zhiju.database import TenantSession, database_router
from zhiju.models import (
    AccountChannelAuthorization, Channel, ChannelPinnedCommentTemplate, ChannelScheduleEntry,
    Drama, OAuthGrant, OAuthGrantScope, OperationPackage, PackageDescription, Tenant, YoutubeVideo,
)
from zhiju.models.release_comments import ReleaseComment, ReleaseCommentSettings
from zhiju.services.oauth_secret_store import EncryptedDatabaseSecretStore
from zhiju.services.youtube_oauth import YouTubeAuthorizationRequired
from zhiju.services.youtube_channel_sync import (
    _api_url, _as_utc, _youtube_post_json, _youtube_request_json, ensure_grant_access_token,
)

BEIJING = ZoneInfo("Asia/Shanghai")
COMMENT_SCOPE = "https://www.googleapis.com/auth/youtube.force-ssl"
logger = logging.getLogger(__name__)


def scheduled_releases(session, day):
    start = datetime.combine(day, time.min, BEIJING).astimezone(timezone.utc).replace(tzinfo=None)
    release_at = func.coalesce(YoutubeVideo.published_at, YoutubeVideo.scheduled_publish_at,
                               ChannelScheduleEntry.planned_utc_time)
    return session.execute(
        select(ChannelScheduleEntry, Channel, Drama, YoutubeVideo, ReleaseComment)
        .join(Channel, Channel.id == ChannelScheduleEntry.channel_id)
        .join(Drama, Drama.id == ChannelScheduleEntry.drama_id)
        .outerjoin(YoutubeVideo, (YoutubeVideo.youtube_video_id == ChannelScheduleEntry.source_video_id)
                   & (YoutubeVideo.channel_id == Channel.id))
        .outerjoin(ReleaseComment, (ReleaseComment.video_id == ChannelScheduleEntry.source_video_id)
                   & (ReleaseComment.channel_id == Channel.id))
        .where(release_at >= start,
               release_at < start + timedelta(days=1),
               ChannelScheduleEntry.status.not_in(("cancelled", "replaced")),
               Channel.deleted_at.is_(None), Channel.status != "deleted")
        .order_by(release_at, ChannelScheduleEntry.id)
    ).all()


def release_time(schedule, video):
    return _as_utc((video.published_at or video.scheduled_publish_at) if video and
                   (video.published_at or video.scheduled_publish_at) else schedule.planned_utc_time)


def _comment_body(session, schedule, channel, now):
    package = session.scalar(
        select(OperationPackage).where(OperationPackage.schedule_id == schedule.id,
                                       OperationPackage.status != "archived")
        .order_by(OperationPackage.version_number.desc()).limit(1)
    )
    if package:
        description = session.scalar(
            select(PackageDescription).where(PackageDescription.package_id == package.id,
                                             PackageDescription.status.not_in(("superseded", "rejected")))
            .order_by(PackageDescription.version_number.desc()).limit(1)
        )
        if description and (description.pinned_comment or "").strip():
            return description.pinned_comment.strip()

    language = (channel.default_language or "").lower()
    aliases = ("pt", "pt-br", "pt-pt") if language in ("pt", "pt-br", "pt-pt") else (language,)
    templates = session.scalars(select(ChannelPinnedCommentTemplate).where(
        ChannelPinnedCommentTemplate.channel_id == channel.id,
        ChannelPinnedCommentTemplate.status == "active",
    ).order_by(ChannelPinnedCommentTemplate.version_number.desc())).all()
    matches = [row for row in templates if row.language.lower() in aliases
               and (row.effective_from is None or _as_utc(row.effective_from) <= now)
               and (row.effective_to is None or _as_utc(row.effective_to) > now)]
    matches.sort(key=lambda row: row.language.lower() != language)
    return matches[0].body.strip() if matches else ""


def _channel_token(session, channel, now):
    grant = session.scalar(
        select(OAuthGrant)
        .join(AccountChannelAuthorization, AccountChannelAuthorization.oauth_grant_id == OAuthGrant.id)
        .join(OAuthGrantScope, OAuthGrantScope.grant_id == OAuthGrant.id)
        .where(AccountChannelAuthorization.channel_id == channel.id,
               AccountChannelAuthorization.verified_youtube_channel_id == channel.youtube_channel_id,
               AccountChannelAuthorization.status == "active",
               OAuthGrant.status == "active", OAuthGrantScope.scope == COMMENT_SCOPE)
        .order_by(AccountChannelAuthorization.verified_at.desc()).limit(1)
    )
    if grant is None:
        return None
    store = EncryptedDatabaseSecretStore(session, get_settings().oauth_encryption_key)
    return ensure_grant_access_token(session, store, grant, now=now)


def _find_comment(video_id, channel_id, body, token):
    page = None
    while True:
        params = {"part": "snippet", "videoId": video_id, "maxResults": 100, "textFormat": "plainText"}
        if page:
            params["pageToken"] = page
        result = _youtube_request_json(_api_url("commentThreads", **params), token)
        for item in result.get("items", []):
            comment = item.get("snippet", {}).get("topLevelComment", {})
            snippet = comment.get("snippet", {})
            if (snippet.get("authorChannelId", {}).get("value") == channel_id
                    and (snippet.get("textOriginal") or snippet.get("textDisplay")) == body):
                return comment.get("id")
        page = result.get("nextPageToken")
        if not page:
            return None


def _process_release(session, schedule, channel, video, receipt, now, *, single_release=False):
    video_id = schedule.source_video_id
    if not video_id or release_time(schedule, video) > now or (video and (video.is_blocked or video.deleted_at)):
        return
    if receipt and (receipt.comment_id or now - _as_utc(receipt.attempted_at) < timedelta(minutes=1)):
        return
    body = receipt.body if receipt else _comment_body(session, schedule, channel, now)
    if not 1 <= len(body) <= 10000:
        return
    token = _channel_token(session, channel, now)
    if not token:
        return
    result = _youtube_request_json(_api_url("videos", part="snippet,status", id=video_id), token)
    if not any(resource.get("id") == video_id
               and resource.get("snippet", {}).get("channelId") == channel.youtube_channel_id
               and resource.get("status", {}).get("privacyStatus") == "public"
               for resource in result.get("items", [])):
        return

    identity = _youtube_request_json(_api_url("channels", part="id", mine="true"), token)
    if not any(item.get("id") == channel.youtube_channel_id for item in identity.get("items", [])):
        return

    existing_id = _find_comment(video_id, channel.youtube_channel_id, body, token)
    if receipt:
        if existing_id:
            receipt.comment_id, receipt.error = existing_id, None
            session.commit()
        return

    if not single_release:
        configuration = session.get(
            ReleaseCommentSettings, session.info["tenant_id"], with_for_update=True, populate_existing=True,
        )
        if not configuration or not configuration.enabled_since or release_time(schedule, video) < _as_utc(configuration.enabled_since):
            session.rollback()
            return
    current = session.scalar(select(ChannelScheduleEntry).where(
        ChannelScheduleEntry.id == schedule.id).with_for_update().execution_options(populate_existing=True))
    if current is None or current.source_video_id != video_id or current.status in {"replaced", "cancelled"}:
        session.rollback()
        return
    receipt = ReleaseComment(video_id=video_id, channel_id=channel.id, body=body,
                             attempted_at=now.replace(tzinfo=None), comment_id=existing_id)
    session.add(receipt)
    try:
        session.commit()
    except IntegrityError:
        session.rollback()
        return
    if existing_id:
        return
    try:
        sent = _youtube_post_json(_api_url("commentThreads", part="snippet"), token, {"snippet": {
            "videoId": video_id, "channelId": channel.youtube_channel_id,
            "topLevelComment": {"snippet": {"textOriginal": body}},
        }})
        receipt.comment_id = sent["snippet"]["topLevelComment"]["id"]
    except (ValueError, KeyError):
        receipt.error = "发送结果待核对，请到 YouTube 查看后再处理"
    session.commit()


def process_single_release(session, day, video_id, now=None):
    """Run the same release checks for an explicitly selected video."""
    now = now or datetime.now(timezone.utc)
    rows = [row for row in scheduled_releases(session, day) if row[0].source_video_id == video_id]
    if len(rows) != 1:
        raise ValueError("当天必须恰有一条排期关联该视频")
    schedule, channel, _, video, receipt = rows[0]
    _process_release(session, schedule, channel, video, receipt, now, single_release=True)
    return session.scalar(select(ReleaseComment).where(ReleaseComment.video_id == video_id))


def run_releases(engine, now=None):
    now = now or datetime.now(timezone.utc)
    day = now.astimezone(BEIJING).date()
    with Session(engine) as session:
        tenants = session.scalars(select(Tenant.id).join(
            ReleaseCommentSettings, ReleaseCommentSettings.tenant_id == Tenant.id
        ).where(Tenant.status == "active", Tenant.lease_expires_at > now.replace(tzinfo=None),
                ReleaseCommentSettings.enabled_since.is_not(None))).all()
    for tenant_id in tenants:
        with TenantSession(bind=engine, info={"tenant_id": tenant_id}) as session:
            releases = scheduled_releases(session, day - timedelta(days=1)) + scheduled_releases(session, day)
            for schedule, channel, _, video, receipt in releases:
                settings = session.get(ReleaseCommentSettings, tenant_id, populate_existing=True)
                due = release_time(schedule, video)
                if not settings or not settings.enabled_since or not _as_utc(settings.enabled_since) <= due <= now:
                    continue
                if not receipt and channel.status in {"paused", "archived"}:
                    continue
                try:
                    _process_release(session, schedule, channel, video, receipt, now)
                except (ValueError, RuntimeError, YouTubeAuthorizationRequired):
                    session.rollback()
                    logger.warning("Unable to check YouTube release comment for schedule %s", schedule.id)


async def release_comment_loop():
    while True:
        try:
            await asyncio.to_thread(lambda: run_releases(database_router.get_active_engine()))
        except Exception:
            logger.exception("Release comment worker failed")
        await asyncio.sleep(60)
