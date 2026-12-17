"""SLA targets and clocks.

Each priority has a target for the first reply and a target for solving the ticket.
The clocks run in calendar hours from when the ticket was created and never pause.
A clock stops when its event happens: the first reply, or the ticket being solved.
"""

from datetime import datetime, timedelta, timezone

HOUR = 3600

# Priority -> (first reply target, solve target), in seconds.
TARGETS: dict[str, tuple[int, int]] = {
    "Urgent": (1 * HOUR, 4 * HOUR),
    "High": (4 * HOUR, 24 * HOUR),
    "Normal": (8 * HOUR, 72 * HOUR),
    "Low": (24 * HOUR, 7 * 24 * HOUR),
}

# A running clock is "due soon" when this share of its target or less is left.
DUE_SOON_SHARE = 0.25


def parse(value: str) -> datetime:
    parsed = datetime.fromisoformat(value)
    return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)


def clock(created_at: str, target_seconds: int, done_at: str | None, now: datetime) -> dict:
    """One target's clock.

    state is "met" (done in time), "on_track", "due_soon" or "breached" (past the target,
    whether it is still running or was done late). seconds_left is negative once late.
    """
    created = parse(created_at)
    due = created + timedelta(seconds=target_seconds)
    end = parse(done_at) if done_at else now
    seconds_left = round((due - end).total_seconds())
    if seconds_left < 0:
        state = "breached"
    elif done_at:
        state = "met"
    elif seconds_left <= target_seconds * DUE_SOON_SHARE:
        state = "due_soon"
    else:
        state = "on_track"
    return {
        "target_seconds": target_seconds,
        "due_at": due.isoformat(timespec="seconds"),
        "done_at": done_at,
        "seconds_left": seconds_left,
        "state": state,
    }


def ticket_sla(priority: str, created_at: str, first_answered_at: str | None, solved_at: str | None, now: datetime) -> dict:
    reply_target, solve_target = TARGETS[priority]
    reply = clock(created_at, reply_target, first_answered_at, now)
    solve = clock(created_at, solve_target, solved_at, now)
    states = {reply["state"], solve["state"]}
    overall = "breached" if "breached" in states else "due_soon" if "due_soon" in states else "ok"
    return {"reply": reply, "solve": solve, "state": overall}
