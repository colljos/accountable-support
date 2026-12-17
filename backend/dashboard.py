"""Numbers for the dashboard. Everything here reads the database and nothing else.

Two parts belong to features built elsewhere, so each is kept in one small place:

- SLA_TARGETS repeats the targets from docs/intent.md. When the SLA feature lands, import its
  targets here instead.
- satisfaction_by_week reads the rating once the satisfaction feature adds one to the tickets
  table (columns `rating` and `rated_at`). Until then it returns no weeks.
"""

from collections import defaultdict
from datetime import datetime, timedelta, timezone
from statistics import mean, median

from sqlalchemy import inspect, select, text
from sqlalchemy.engine import Engine

from .db import PRIORITIES, tickets

HOUR = timedelta(hours=1)
# (first reply, solve) per priority, in calendar time.
SLA_TARGETS = {
    "Urgent": (1 * HOUR, 4 * HOUR),
    "High": (4 * HOUR, 24 * HOUR),
    "Normal": (8 * HOUR, 72 * HOUR),
    "Low": (24 * HOUR, 168 * HOUR),
}


def parse(value: str | None) -> datetime | None:
    if not value:
        return None
    parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def week_start(moment: datetime) -> str:
    """The Monday of the week, as a date string."""
    return (moment - timedelta(days=moment.weekday())).date().isoformat()


def week_range(first: str, last: str) -> list[str]:
    weeks, day = [], datetime.fromisoformat(first)
    end = datetime.fromisoformat(last)
    while day <= end:
        weeks.append(day.date().isoformat())
        day += timedelta(days=7)
    return weeks


def breached(created: datetime, done: datetime | None, target: timedelta, now: datetime) -> bool:
    """A target is breached when it was met late, or is still unmet and already past."""
    return (done or now) - created > target


def satisfaction_by_week(engine: Engine) -> list[dict]:
    columns = {c["name"] for c in inspect(engine).get_columns("tickets")}
    if not {"rating", "rated_at"} <= columns:
        return []
    with engine.connect() as conn:
        rows = conn.execute(
            text("SELECT rating, rated_at FROM tickets WHERE rating IS NOT NULL AND rated_at IS NOT NULL")
        ).all()
    by_week: dict[str, list[int]] = defaultdict(list)
    for rating, rated_at in rows:
        by_week[week_start(parse(rated_at))].append(rating)
    return [
        {"week": week, "average": round(mean(values), 2), "count": len(values)}
        for week, values in sorted(by_week.items())
    ]


def build_dashboard(engine: Engine, now: datetime | None = None) -> dict:
    now = now or datetime.now(timezone.utc)
    with engine.connect() as conn:
        rows = conn.execute(select(tickets)).all()

    parsed = [
        (r.priority, parse(r.created_at), parse(r.first_answered_at), parse(r.solved_at)) for r in rows
    ]
    weeks = week_range(
        week_start(min((p[1] for p in parsed), default=now)), week_start(now)
    )
    volume = {w: {"week": w, "created": 0, "solved": 0} for w in weeks}
    breaches = {w: {"week": w, "first_reply": 0, "solve": 0} for w in weeks}
    reply_hours: dict[str, list[float]] = defaultdict(list)
    solve_hours: dict[str, list[float]] = defaultdict(list)
    breach_by_priority = {p: {"priority": p, "first_reply": 0, "solve": 0} for p in PRIORITIES}

    for priority, created, answered, solved in parsed:
        week = week_start(created)
        volume[week]["created"] += 1
        if solved:
            volume.setdefault(week_start(solved), {"week": week_start(solved), "created": 0, "solved": 0})
            volume[week_start(solved)]["solved"] += 1
        if answered:
            reply_hours[priority].append((answered - created) / HOUR)
        if solved:
            solve_hours[priority].append((solved - created) / HOUR)
        reply_target, solve_target = SLA_TARGETS[priority]
        if breached(created, answered, reply_target, now):
            breaches[week]["first_reply"] += 1
            breach_by_priority[priority]["first_reply"] += 1
        if breached(created, solved, solve_target, now):
            breaches[week]["solve"] += 1
            breach_by_priority[priority]["solve"] += 1

    def med(values: list[float]) -> float | None:
        return round(median(values), 1) if values else None

    total_breached = sum(b["first_reply"] + b["solve"] for b in breach_by_priority.values())
    all_replies = [h for v in reply_hours.values() for h in v]
    all_solves = [h for v in solve_hours.values() for h in v]
    satisfaction = satisfaction_by_week(engine)
    ratings = sum(w["count"] for w in satisfaction)
    return {
        "summary": {
            "tickets": len(rows),
            "open": sum(1 for r in rows if r.status != "Solved"),
            "median_first_reply_hours": med(all_replies),
            "median_solve_hours": med(all_solves),
            "breaches": total_breached,
            "satisfaction_average": round(
                sum(w["average"] * w["count"] for w in satisfaction) / ratings, 2
            )
            if ratings
            else None,
        },
        "volume_by_week": [volume[w] for w in sorted(volume)],
        "response_by_priority": [
            {
                "priority": p,
                "first_reply_hours": med(reply_hours[p]),
                "solve_hours": med(solve_hours[p]),
            }
            for p in PRIORITIES
        ],
        "breaches_by_week": [breaches[w] for w in weeks],
        "breaches_by_priority": list(breach_by_priority.values()),
        "satisfaction_by_week": satisfaction,
    }
