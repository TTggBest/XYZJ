from datetime import date, datetime, timedelta, timezone

import pytest

from test_v14_runs import store

from zhiju.database import TenantSession
from zhiju.models import ChannelScheduleEntry, Tenant
from zhiju.models.release_comments import ReleaseComment, ReleaseCommentSettings
from zhiju.services import release_comments as releases
from zhiju.api.release_comments import daily_releases, mark_pinned, pending_reminders


@pytest.mark.parametrize("lost_response", [False, True])
def test_worker_waits_for_public_video_and_does_not_post_twice(store, monkeypatch, lost_response):
    now = datetime(2026, 12, 22, 16, 35, tzinfo=timezone.utc)
    with TenantSession(store, info={"tenant_id": "tenant-a"}) as session:
        session.add_all([
            Tenant(id="tenant-a", company_name="测试", short_name="测试", lease_expires_at=datetime(2027, 1, 1)),
            ReleaseCommentSettings(tenant_id="tenant-a", enabled_since=datetime(2026, 12, 22, 16)),
            ChannelScheduleEntry(
                channel_id="channel-a", drama_id="drama-a", publish_slot_id="slot",
                publish_date=date(2026, 12, 23), planned_local_time=datetime(2026, 12, 23, 0, 30),
                planned_beijing_time=datetime(2026, 12, 23, 0, 30),
                planned_utc_time=datetime(2026, 12, 22, 16, 30),
                source_video_id="video-1", status="confirmed", idempotency_key="today",
            ),
        ])
        session.commit()

    monkeypatch.setattr(releases, "_comment_body", lambda *args: "准备好的评论")
    monkeypatch.setattr(releases, "_channel_token", lambda *args: "channel-token")
    identity = "another-channel"
    privacy = "private"
    sends = []
    visible_comment = False

    def get(url, token):
        assert token == "channel-token"
        if "/videos?" in url:
            return {"items": [{"id": "video-1", "snippet": {"channelId": "UC-a"},
                               "status": {"privacyStatus": privacy}}]}
        if "/channels?" in url:
            return {"items": [{"id": identity}]}
        return {"items": [{"snippet": {"topLevelComment": {
            "id": "comment-1", "snippet": {
                "authorChannelId": {"value": "UC-a"}, "textOriginal": "准备好的评论",
            },
        }}}]} if visible_comment else {"items": []}

    def post(url, token, body):
        sends.append(body["snippet"])
        if lost_response:
            raise ValueError("connection lost")
        return {"snippet": {"topLevelComment": {"id": "comment-1"}}}

    monkeypatch.setattr(releases, "_youtube_request_json", get)
    monkeypatch.setattr(releases, "_youtube_post_json", post)
    releases.run_releases(store, now)
    assert not sends
    privacy = "public"
    releases.run_releases(store, now)
    assert not sends
    identity = "UC-a"
    releases.run_releases(store, now)
    releases.run_releases(store, now)
    if lost_response:
        later = now + timedelta(minutes=2)
        releases.run_releases(store, later)
        assert len(sends) == 1
        visible_comment = True
        releases.run_releases(store, later)
    assert sends == [{"videoId": "video-1", "channelId": "UC-a",
                      "topLevelComment": {"snippet": {"textOriginal": "准备好的评论"}}}]

    with TenantSession(store, info={"tenant_id": "tenant-a"}) as session:
        assert session.query(ReleaseComment).one().comment_id == "comment-1"
        assert len(releases.scheduled_releases(session, date(2026, 12, 23))) == 1
        assert not releases.scheduled_releases(session, date(2026, 12, 22))
        assert daily_releases(date(2026, 12, 23), session)["items"][0]["status"] == "needs_pin"
        assert pending_reminders(session) == {"pending_pins": 1}
        assert mark_pinned("video-1", session) == {"pinned": True}
        assert daily_releases(date(2026, 12, 23), session)["items"][0]["status"] == "pinned"
        assert pending_reminders(session) == {"pending_pins": 0}
    with TenantSession(store, info={"tenant_id": "tenant-b"}) as session:
        assert session.query(ReleaseComment).count() == 0
