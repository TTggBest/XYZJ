from datetime import datetime, timezone
from datetime import timedelta

import pytest

from sqlalchemy import create_engine

from test_schedule_video_edit import _schedule_fixture
from zhiju.database import TenantSession
from zhiju.models import Base, Channel, Drama, DramaAlias, YoutubeVideo, SyncWatermark, ChannelScheduleEntry
from zhiju.services.schedule_youtube import reconcile_channel_schedules, schedule_video_reviews, select_schedule_video
from zhiju.services.identity import ConflictError


NOW = datetime(2026, 10, 16, tzinfo=timezone.utc)


@pytest.fixture
def fixture():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with TenantSession(engine, info={"tenant_id": "tenant-a"}) as session:
        schedule = _schedule_fixture(session)
        schedule.source_video_id = schedule.source_video_url = None
        session.get(Channel, schedule.channel_id).default_language = "ar"
        watermark = SyncWatermark(channel_id=schedule.channel_id, data_type="videos", status="completed", data_through_at=NOW)
        session.add(watermark)
        session.commit()
        yield session, schedule, watermark
    engine.dispose()


def add_video(session, schedule, video_id="candidate01", **changes):
    title = session.get(Drama, schedule.drama_id).chinese_title
    values = dict(youtube_video_id=video_id, channel_id=schedule.channel_id, title=title,
        original_file_name=f"{title}_阿拉伯语.mp4", uploaded_at=NOW - timedelta(days=1),
        upload_status="processed", privacy_status="private", publish_status="draft",
        url=f"https://youtu.be/{video_id}", source="youtube_sync", last_synced_at=NOW)
    values.update(changes)
    video = YoutubeVideo(**values)
    session.add(video)
    session.commit()
    return video


@pytest.mark.parametrize("title", ["求求了，能不用马甲闪婚吗_印地语", "求求了能不用马甲闪婚吗_印地语", "本地化标题"])
def test_punctuation_does_not_prevent_upload_discovery_or_auto_binding(fixture, title):
    session, schedule, _ = fixture
    session.get(Channel, schedule.channel_id).default_language = "hi"
    session.get(Drama, schedule.drama_id).chinese_title = "求求了，能不用马甲闪婚吗"
    add_video(session, schedule, title=title, original_file_name="求求了能不用马甲闪婚吗_印地语.mp4")
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert review["videos"][0]["selectable"]
    assert review["warnings"] == []
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    assert schedule.source_video_id == "candidate01"


def test_unscheduled_alias_collision_requires_exact_title(fixture):
    session, schedule, _ = fixture
    other = _schedule_fixture(session)
    session.get(Drama, schedule.drama_id).chinese_title = "盛夏，重逢"
    session.add(DramaAlias(drama_id=other.drama_id, alias="盛夏！重逢", normalized_alias="盛夏!重逢"))
    video = add_video(session, schedule, original_file_name="盛夏重逢_阿拉伯语.mp4")
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert "identity_conflict" in [w["code"] for w in review["warnings"]]
    with pytest.raises(ConflictError):
        select_schedule_video(session, schedule.id, "candidate01", confirm_unknown=True)
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    assert schedule.source_video_id is None
    video.original_file_name = "盛夏,重逢_阿拉伯语.mp4"
    session.commit()
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    assert schedule.source_video_id == "candidate01"


@pytest.mark.parametrize("case", ["wrong_file", "wrong_id", "wrong_title", "language"])
def test_punctuation_fallback_does_not_override_conflicting_evidence(fixture, case):
    session, schedule, _ = fixture
    other = _schedule_fixture(session)
    session.get(Channel, schedule.channel_id).default_language = "hi"
    session.get(Drama, schedule.drama_id).chinese_title = "盛夏，重逢"
    session.get(Drama, other.drama_id).chinese_title = "盛夏，离别"
    add_video(session, schedule,
              title="盛夏，离别_印地语" if case == "wrong_title" else "盛夏重逢_印地语",
              original_file_name={"wrong_file": "盛夏离别_印地语.mp4", "language": "盛夏重逢_印尼语.mp4"}.get(case, "盛夏重逢_印地语.mp4"),
              drama_id=other.drama_id if case == "wrong_id" else None)
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert ("language_error" if case == "language" else "identity_conflict") in [w["code"] for w in review["warnings"]]
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    assert schedule.source_video_id is None


@pytest.mark.parametrize("language", ["巴西葡萄牙语", "pt", "pt-BR", "pt-PT"])
def test_portuguese_region_variants_are_not_conflicting_languages(fixture, language):
    session, schedule, _ = fixture
    session.get(Channel, schedule.channel_id).default_language = "pt-BR"
    session.get(Drama, schedule.drama_id).chinese_title = "盛夏，重逢"
    add_video(session, schedule, title="盛夏，重逢_葡萄牙语", original_file_name=f"盛夏重逢_{language}.mp4")
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert review["videos"][0]["language_check"] == "match"
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    assert schedule.source_video_id == "candidate01"


@pytest.mark.parametrize("privacy,scheduled,expected,warning", [
    ("private", None, "private", None),
    ("unlisted", None, "unlisted", None),
    ("private", datetime(2026, 9, 7, 10, tzinfo=timezone.utc), "scheduled", "schedule_overdue"),
    ("private", datetime(2026, 11, 7, 10, tzinfo=timezone.utc), "scheduled", "schedule_mismatch"),
    ("public", None, "public", "public_history"),
])
def test_publication_states_and_schedule_warnings(fixture, privacy, scheduled, expected, warning):
    session, schedule, _ = fixture
    add_video(session, schedule, privacy_status=privacy, scheduled_publish_at=scheduled)
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert review["videos"][0]["state"] == expected
    if warning:
        assert warning in [w["code"] for w in review["warnings"]]
    assert schedule.is_published is False  # Old public videos are never assigned to this new schedule.
    assert bool(schedule.source_video_id) is (privacy != "public")


@pytest.mark.parametrize("privacy", ["private", "unlisted"])
def test_unscheduled_upload_before_publish_date_is_normal_but_overdue_still_warns(fixture, privacy):
    session, schedule, _ = fixture
    schedule.planned_utc_time = NOW + timedelta(days=10)
    session.commit()
    add_video(session, schedule, privacy_status=privacy)
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert review["selected"]["state"] == privacy
    assert review["warnings"] == []
    overdue = schedule_video_reviews(session, [schedule], now=NOW + timedelta(days=11))[schedule.id]
    assert "publish_overdue" in [w["code"] for w in overdue["warnings"]]


@pytest.mark.parametrize("other_public", [False, True])
def test_bound_public_video_is_normal_and_only_other_public_uploads_warn(fixture, other_public):
    session, schedule, _ = fixture
    video = add_video(session, schedule, privacy_status="public", publish_status="published")
    schedule.source_video_id = video.youtube_video_id
    session.commit()
    if other_public:
        add_video(session, schedule, "other-public", privacy_status="public", publish_status="published")
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert review["selected"]["state"] == "public"
    assert review["selected"]["selectable"] is False
    assert review["public_count"] == (2 if other_public else 1)
    if other_public:
        warning = next(w for w in review["warnings"] if w["code"] == "public_history")
        assert warning["message"] == "该剧在本频道另有 1 个相关视频已公开或曾公开，请核对是否重复安排"
    else:
        assert review["warnings"] == []
        assert review["warning_level"] is None


def test_bound_previously_public_video_returned_to_private_still_warns(fixture):
    from zhiju.models import YoutubeVideoStatusHistory
    session, schedule, _ = fixture
    video = add_video(session, schedule)
    schedule.source_video_id = video.youtube_video_id
    session.add(YoutubeVideoStatusHistory(video_id=video.id, new_publish_status="published",
        new_privacy_status="public", reason="以前公开", source="youtube_sync", changed_at=NOW))
    session.commit()
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert "previously_public" in [w["code"] for w in review["warnings"]]
    assert review["selected"]["selectable"] is False


def test_explicit_choice_survives_resync_and_cannot_be_used_by_another_schedule(fixture):
    session, schedule, _ = fixture
    add_video(session, schedule, "first-video")
    add_video(session, schedule, "later-video", uploaded_at=NOW)
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    select_schedule_video(session, schedule.id, "later-video")
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    assert schedule.source_video_id == "later-video"
    assert schedule.source_video_overridden is True
    other = _schedule_fixture(session)
    other.channel_id, other.drama_id = schedule.channel_id, schedule.drama_id
    other.source_video_id = None
    session.commit()
    with pytest.raises(ConflictError):
        select_schedule_video(session, other.id, "later-video")


@pytest.mark.parametrize("change,warning", [
    ({"original_file_name": "{title}_英语.mp4"}, "language_error"),
    ({"original_file_name": None}, "language_unknown"),
    ({"upload_status": "uploaded"}, "video_processing"),
    ({"upload_status": "rejected", "publish_status": "error"}, "video_error"),
])
def test_uncertain_or_wrong_uploads_are_not_automatically_bound(fixture, change, warning):
    session, schedule, _ = fixture
    title = session.get(Drama, schedule.drama_id).chinese_title
    change = {k: v.replace("{title}", title) if isinstance(v, str) else v for k, v in change.items()}
    add_video(session, schedule, **change)
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert schedule.source_video_id is None
    assert warning in [w["code"] for w in review["warnings"]]


def test_language_error_cannot_be_overridden_by_selection(fixture):
    session, schedule, _ = fixture
    title = session.get(Drama, schedule.drama_id).chinese_title
    add_video(session, schedule, original_file_name=f"{title}_英语.mp4")
    with pytest.raises(ConflictError):
        select_schedule_video(session, schedule.id, "candidate01", confirm_unknown=True)
    assert schedule.source_video_id is None


def test_absent_unbound_upload_does_not_remain_a_candidate_or_warning(fixture):
    session, schedule, _ = fixture
    add_video(session, schedule, last_synced_at=NOW - timedelta(days=1))
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert review["videos"] == []
    assert review["warnings"] == []
    assert review["empty_label"] == "本次未上传"


def test_unknown_language_requires_explicit_confirmation(fixture):
    session, schedule, _ = fixture
    add_video(session, schedule, original_file_name=None)
    with pytest.raises(ConflictError):
        select_schedule_video(session, schedule.id, "candidate01")
    select_schedule_video(session, schedule.id, "candidate01", confirm_unknown=True)
    assert schedule.source_video_id == "candidate01"


def test_failed_sync_preserves_binding_and_does_not_claim_missing_upload(fixture):
    session, schedule, watermark = fixture
    add_video(session, schedule)
    select_schedule_video(session, schedule.id, "candidate01")
    watermark.status = "failed"
    session.commit()
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert schedule.source_video_id == "candidate01"
    assert review["sync_complete"] is False
    assert review["empty_label"] != "本次未上传"


def test_two_pending_schedules_for_same_drama_require_manual_allocation(fixture):
    session, schedule, _ = fixture
    other = _schedule_fixture(session)
    other.channel_id, other.drama_id = schedule.channel_id, schedule.drama_id
    other.source_video_id = None
    session.commit()
    add_video(session, schedule)
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    assert schedule.source_video_id is None and other.source_video_id is None
    assert "multiple_schedules" in [w["code"] for w in schedule_video_reviews(session, [schedule])[schedule.id]["warnings"]]


def test_missing_upload_time_in_any_candidate_prevents_claiming_an_oldest_default(fixture):
    session, schedule, _ = fixture
    add_video(session, schedule, "known-time1")
    add_video(session, schedule, "unknown-time", uploaded_at=None)
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    assert schedule.source_video_id is None


def test_single_verified_upload_does_not_need_a_time_to_disambiguate(fixture):
    session, schedule, _ = fixture
    add_video(session, schedule, uploaded_at=None)
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    assert schedule.source_video_id == "candidate01"


def test_wrong_language_scheduled_upload_has_urgent_warning_even_if_other_upload_is_valid(fixture):
    session, schedule, _ = fixture
    title = session.get(Drama, schedule.drama_id).chinese_title
    add_video(session, schedule, "bad-lang001", original_file_name=f"{title}_英语.mp4", scheduled_publish_at=NOW + timedelta(days=1))
    add_video(session, schedule, "good-lang01")
    reconcile_channel_schedules(session, schedule.channel_id, now=NOW)
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert schedule.source_video_id == "good-lang01"
    assert "wrong_language_scheduled" in [w["code"] for w in review["warnings"]]


def test_matching_schedule_in_other_timezone_does_not_warn_about_a_false_time_difference(fixture):
    session, schedule, _ = fixture
    schedule.planned_utc_time = NOW + timedelta(days=1)
    from zhiju.schemas.youtube import VideoUpsert
    payload = VideoUpsert(youtube_video_id="timezone01", channel_id=schedule.channel_id,
        title="测试", url="https://youtu.be/timezone01", privacy_status="private", publish_status="scheduled",
        scheduled_publish_at=(NOW + timedelta(days=1)).astimezone(timezone(timedelta(hours=3))))
    assert payload.scheduled_publish_at.hour == 0
    add_video(session, schedule, scheduled_publish_at=payload.scheduled_publish_at)
    session.commit()
    review = schedule_video_reviews(session, [schedule], now=NOW)[schedule.id]
    assert "schedule_mismatch" not in [w["code"] for w in review["warnings"]]


def test_sync_defaults_to_oldest_matching_language_and_exposes_duplicates():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    now = datetime(2026, 10, 16, tzinfo=timezone.utc)
    with TenantSession(engine, info={"tenant_id": "tenant-a"}) as session:
        schedule = _schedule_fixture(session)
        schedule.source_video_id = None
        schedule.source_video_url = None
        session.get(Channel, schedule.channel_id).default_language = "ar"
        from zhiju.models import Drama
        title = session.get(Drama, schedule.drama_id).chinese_title
        for video_id, language, privacy, day in [
            ("old-public1", "阿拉伯语", "public", 1),
            ("new-private", "阿拉伯语", "private", 3),
            ("first-new01", "阿拉伯语", "private", 2),
            ("wrong-lang1", "英语", "private", 1),
        ]:
            session.add(YoutubeVideo(
                youtube_video_id=video_id, channel_id=schedule.channel_id,
                title=title, original_file_name=f"{title}_{language}.mp4",
                uploaded_at=datetime(2026, 10, day, tzinfo=timezone.utc),
                upload_status="processed", url=f"https://youtu.be/{video_id}",
                privacy_status=privacy, publish_status="published" if privacy == "public" else "draft",
                source="youtube_sync", last_synced_at=now,
            ))
        session.add(SyncWatermark(channel_id=schedule.channel_id, data_type="videos", status="completed", data_through_at=now))
        session.commit()
        reconcile_channel_schedules(session, schedule.channel_id, now=now)
        review = schedule_video_reviews(session, [schedule], now=now)[schedule.id]
        assert schedule.source_video_id == "first-new01"
        assert review["public_count"] == 1
        assert "multiple_candidates" in [w["code"] for w in review["warnings"]]
        wrong = next(v for v in review["videos"] if v["video_id"] == "wrong-lang1")
        assert wrong["language_check"] == "mismatch"
        assert wrong["selectable"] is False


def test_bengali_filename_matches_and_auto_binds_processed_upload(fixture):
    session,schedule,_=fixture
    session.get(Channel,schedule.channel_id).default_language='bn'
    title=session.get(Drama,schedule.drama_id).chinese_title
    add_video(session,schedule,original_file_name=f'{title}_孟加拉语.mp4')
    reconcile_channel_schedules(session,schedule.channel_id,now=NOW)
    assert schedule.source_video_id=='candidate01'
    assert schedule.is_uploaded is True
    review=schedule_video_reviews(session,[schedule],now=NOW)[schedule.id]
    assert review['selected']['language_check']=='match'


@pytest.mark.parametrize('changes',[{'upload_status':'uploaded'},{'region_restriction':{'blocked':['BD']}}])
def test_unbound_upload_is_visible_and_only_processed_upload_is_selectable(fixture,changes):
    session,schedule,_=fixture
    add_video(session,schedule,**changes)
    review=schedule_video_reviews(session,[schedule],now=NOW)[schedule.id]
    assert review['videos'][0]['video_id']=='candidate01'
    assert review['empty_label']=='已上传 · 待绑定排期'
    assert review['videos'][0]['selectable'] == ('region_restriction' in changes)
    assert schedule.source_video_id is None


def test_full_schedule_update_time_uses_success_watermark_even_with_empty_filter(fixture):
    from zhiju.services.operations import list_channel_schedule_page
    from zhiju.schemas.operations import ChannelSchedulePage
    session,schedule,watermark=fixture
    watermark.last_completed_at=NOW
    watermark.status='failed'
    watermark.last_failed_at=NOW+timedelta(hours=1)
    session.commit()
    result=ChannelSchedulePage.model_validate(list_channel_schedule_page(
        session,channel_id=schedule.channel_id,query='no matching drama'))
    assert result.items==[]
    assert result.video_updated_at.replace(tzinfo=timezone.utc)==NOW


def test_other_channels_pending_same_drama_do_not_warn_on_bound_video(fixture):
    session, schedule, _ = fixture
    add_video(session, schedule)
    schedule.source_video_id = 'candidate01'
    schedule.planned_utc_time = NOW + timedelta(days=10)
    other = _schedule_fixture(session)
    other.drama_id = schedule.drama_id
    other.source_video_id = None
    third = _schedule_fixture(session)
    third.channel_id = other.channel_id
    third.drama_id = schedule.drama_id
    third.source_video_id = None
    session.commit()
    reviews = schedule_video_reviews(session, [schedule, other], now=NOW)
    assert 'multiple_schedules' not in [w['code'] for w in reviews[schedule.id]['warnings']]
    assert 'multiple_schedules' in [w['code'] for w in reviews[other.id]['warnings']]
