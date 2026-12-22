from datetime import date, datetime

from fastapi.testclient import TestClient

from test_v14_runs import store
from zhiju.app import create_app
from zhiju.auth_context import get_tenant_db
from zhiju.database import TenantSession
from zhiju.models import (
    Channel, ChannelScheduleEntry, MediaAsset, OperationPackage, PackageCoverVariant,
    PackageDescription, PackageOutputCopyState, PackageTitle, WorkOrder,
)
from zhiju.models.schedule_plan import ChannelSchedulePlan
from zhiju.services.day_status import calendar_status


def test_calendar_schedule_uses_beijing_day_and_eligible_channels(store):
    with TenantSession(store, info={"tenant_id": "tenant-a"}) as session:
        session.get(Channel, "channel-a").daily_publish_count = 1
        session.add_all([
            Channel(id="second", youtube_channel_id="UC-second", original_name="运营频道",
                    status="configured", daily_publish_count=1),
            Channel(id="mother", youtube_channel_id="UC-mother", original_name="母频道",
                    status="active", daily_publish_count=0),
        ])
        for key, channel, day, status in [
            ("a1", "channel-a", 11, "planned"),
            ("a2", "channel-a", 12, "planned"),
            ("b2", "second", 12, "published"),
            ("b3", "second", 13, "cancelled"),
        ]:
            session.add(ChannelScheduleEntry(
                channel_id=channel, drama_id="drama-a", publish_slot_id="slot",
                publish_date=date(2026, 12, day - 1), planned_local_time=datetime(2026, 12, day - 1, 17),
                planned_beijing_time=datetime(2026, 12, day, 1), planned_utc_time=datetime(2026, 12, day - 1, 17),
                status=status, idempotency_key=key,
            ))
        session.add(ChannelSchedulePlan(
            channel_id="second", host_id="device", status="failed",
            input_snapshot={"start_date": "2026-12-12", "end_date": "2026-12-13"},
        ))
        session.commit()
        assert calendar_status(session, "schedule", date(2026, 12, 10), date(2026, 12, 13)) == {
            "2026-12-10": "empty", "2026-12-11": "partial",
            "2026-12-12": "complete", "2026-12-13": "error",
        }


def test_production_calendar_uses_actual_completion_and_latest_package(store):
    app = create_app()

    def tenant_db():
        with TenantSession(store, info={"tenant_id": "tenant-a"}) as session:
            yield session
    app.dependency_overrides[get_tenant_db] = tenant_db
    client = TestClient(app)

    def status(kind):
        response = client.get("/api/v3/calendar-status", params={
            "kind": kind, "start": "2026-10-16", "end": "2026-10-17",
        })
        assert response.status_code == 200, response.text
        assert response.json()["2026-10-16"] == "empty"
        return response.json()["2026-10-17"]

    assert status("workorder") == status("package") == "partial"
    with TenantSession(store, info={"tenant_id": "tenant-a"}) as session:
        session.get(WorkOrder, "work-a").status = "completed"
        session.get(OperationPackage, "package-a").status = "delivered"
        session.commit()
    assert status("workorder") == "complete"
    assert status("package") == "partial"

    with TenantSession(store, info={"tenant_id": "tenant-a"}) as session:
        session.get(WorkOrder, "work-a").community_count = 0
        session.get(OperationPackage, "package-a").status = "review_pending"
        copied_outputs = [("description", "description")]
        session.add(PackageDescription(
            id="description", package_id="package-a", version_number=1, language="tr", localized_text="详情",
        ))
        for number in (1, 2, 3):
            title_id, cover_id, asset_id = f"title-{number}", f"cover-{number}", f"logo-{number}"
            session.add_all([
                PackageTitle(id=title_id, package_id="package-a", variant_number=number, localized_title="标题"),
                PackageCoverVariant(id=cover_id, package_id="package-a", title_id=title_id,
                                    aspect_ratio="16:9", creative_prompt="封面提示词", asset_id=asset_id),
                MediaAsset(id=asset_id, operation_package_id="package-a", storage_provider="local",
                           storage_key=asset_id, asset_type="image", asset_role="thumbnail", status="ready",
                           sha256="0" * 64, file_size_bytes=1),
            ])
            copied_outputs.extend([("title", title_id), ("cover", cover_id)])
        session.add_all([
            PackageOutputCopyState(package_id="package-a", output_type=kind, output_id=output_id,
                                   copied_at=datetime(2026, 10, 17))
            for kind, output_id in copied_outputs
        ])
        session.commit()
    assert status("workorder") == status("package") == "complete"
    with TenantSession(store, info={"tenant_id": "tenant-a"}) as session:
        session.get(WorkOrder, "work-a").status = "failed"
        session.add(OperationPackage(work_order_id="work-a", channel_id="channel-a", drama_id="drama-a",
                                     version_number=2, status="failed"))
        session.commit()
    assert status("workorder") == status("package") == "error"
    assert client.get("/api/v3/calendar-status?kind=package&start=2026-01-01&end=2026-02-01").status_code == 422
