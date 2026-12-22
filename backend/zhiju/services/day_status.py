from collections import defaultdict
from datetime import date, datetime, time, timedelta

from sqlalchemy import case, func, select

from zhiju.models import Channel, ChannelScheduleEntry, OperationTask, WorkOrder
from zhiju.models.schedule_plan import ChannelSchedulePlan
from zhiju.models.v14 import V14Run


def _status(total, done, expected, failed):
    if failed:
        return "error"
    if not total:
        return "empty"
    return "complete" if done == expected else "partial"


def calendar_status(session, kind, start, end):
    days = [start + timedelta(days=offset) for offset in range((end - start).days + 1)]
    if kind == "schedule":
        return _schedule_status(session, days, start, end)

    if kind == "package":
        return _package_status(session, days, start, end)
    rows = session.execute(
        select(OperationTask.task_date, case(
            (V14Run.status.in_(("interrupted", "needs_user_review")), "failed"),
            else_=func.coalesce(WorkOrder.status, OperationTask.status),
        ))
        .outerjoin(WorkOrder, WorkOrder.task_id == OperationTask.id)
        .outerjoin(V14Run, V14Run.work_order_id == WorkOrder.id)
        .where(OperationTask.task_date.between(start, end), OperationTask.status != "cancelled",
               (WorkOrder.id.is_(None) | (WorkOrder.status != "cancelled")))
    )
    complete = "completed"

    daily = defaultdict(list)
    for day, status in rows:
        daily[day].append(status)
    return {
        day.isoformat(): _status(
            sum(value is not None for value in daily[day]), daily[day].count(complete),
            len(daily[day]), "failed" in daily[day],
        )
        for day in days
    }


def _package_status(session, days, start, end):
    from zhiju.services.package_outputs import list_package_operation_overview, package_progress_complete

    daily = defaultdict(dict)
    for item in list_package_operation_overview(session, production_range=(start, end)):
        if item["package_status"] != "archived" and item["work_order_status"] != "cancelled":
            daily[item["production_date"]][item["package_id"]] = item

    expected = dict(session.execute(
        select(OperationTask.task_date, func.count(OperationTask.id))
        .where(OperationTask.task_date.between(start, end), OperationTask.status != "cancelled")
        .group_by(OperationTask.task_date)
    ).all())
    return {
        day.isoformat(): _status(
            len(daily[day]), sum(package_progress_complete(item) for item in daily[day].values()),
            max(len(daily[day]), expected.get(day, 0)),
            any(item["package_status"] == "failed" for item in daily[day].values()),
        )
        for day in days
    }


def _schedule_status(session, days, start, end):
    channel_scope = (
        Channel.deleted_at.is_(None), Channel.status.not_in(("paused", "archived", "deleted")),
    )
    expected = set(session.scalars(
        select(Channel.id).where(*channel_scope, Channel.daily_publish_count > 0)
    ))
    scheduled = defaultdict(set)
    for when, channel_id in session.execute(
        select(ChannelScheduleEntry.planned_beijing_time, ChannelScheduleEntry.channel_id)
        .join(Channel, Channel.id == ChannelScheduleEntry.channel_id)
        .where(*channel_scope, ChannelScheduleEntry.status.not_in(("cancelled", "replaced")),
               ChannelScheduleEntry.planned_beijing_time >= datetime.combine(start, time.min),
               ChannelScheduleEntry.planned_beijing_time < datetime.combine(end + timedelta(days=1), time.min))
    ):
        scheduled[when.date()].add(channel_id)

    failed = set()
    plan_start = ChannelSchedulePlan.input_snapshot["start_date"].as_string()
    plan_end = ChannelSchedulePlan.input_snapshot["end_date"].as_string()
    for channel_id, first, last in session.execute(
        select(ChannelSchedulePlan.channel_id, plan_start, plan_end)
        .join(Channel, Channel.id == ChannelSchedulePlan.channel_id)
        .where(*channel_scope, ChannelSchedulePlan.status == "failed",
               plan_start <= end.isoformat(), plan_end >= start.isoformat())
    ):
        for day in days:
            if first <= day.isoformat() <= last and channel_id not in scheduled[day]:
                failed.add(day)

    return {
        day.isoformat(): _status(
            len(scheduled[day]), len(scheduled[day] & expected),
            max(1, len(expected)), day in failed,
        )
        for day in days
    }
