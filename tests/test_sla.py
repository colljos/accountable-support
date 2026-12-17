from datetime import datetime, timedelta, timezone

import pytest

from backend.sla import TARGETS, clock, ticket_sla

NOW = datetime(2026, 6, 1, 12, 0, tzinfo=timezone.utc)


def ago(**kwargs) -> str:
    return (NOW - timedelta(**kwargs)).isoformat(timespec="seconds")


def test_targets_per_priority():
    hour = 3600
    assert TARGETS == {
        "Urgent": (1 * hour, 4 * hour),
        "High": (4 * hour, 24 * hour),
        "Normal": (8 * hour, 72 * hour),
        "Low": (24 * hour, 168 * hour),
    }


def test_running_clock_counts_calendar_hours_from_creation():
    result = clock(ago(hours=2), 8 * 3600, None, NOW)
    assert result["seconds_left"] == 6 * 3600
    assert result["state"] == "on_track"


def test_running_clock_is_due_soon_in_the_last_quarter():
    assert clock(ago(hours=6, minutes=30), 8 * 3600, None, NOW)["state"] == "due_soon"
    assert clock(ago(hours=5), 8 * 3600, None, NOW)["state"] == "on_track"


def test_running_clock_past_target_is_breached_with_negative_time_left():
    result = clock(ago(hours=3), 3600, None, NOW)
    assert result["state"] == "breached"
    assert result["seconds_left"] == -2 * 3600


def test_stopped_clock_is_met_or_breached_and_does_not_keep_running():
    created = ago(hours=10)
    in_time = clock(created, 3600, ago(hours=9, minutes=30), NOW)
    assert in_time["state"] == "met" and in_time["seconds_left"] == 1800
    late = clock(created, 3600, ago(hours=8), NOW)
    assert late["state"] == "breached" and late["seconds_left"] == -3600


def test_ticket_state_is_the_worst_of_its_two_clocks():
      # Urgent has a one hour reply target.
    assert ticket_sla("Urgent", ago(minutes=30), None, None, NOW)["state"] == "ok"
    assert ticket_sla("Urgent", ago(minutes=50), None, None, NOW)["state"] == "due_soon"
    answered = ticket_sla("Urgent", ago(hours=2), ago(minutes=30), None, NOW)
    assert answered["reply"]["state"] == "breached" and answered["state"] == "breached"
    solved = ticket_sla("Normal", ago(days=1), ago(hours=23), ago(hours=20), NOW)
    assert solved["state"] == "ok"


@pytest.mark.parametrize("priority", list(TARGETS))
def test_every_priority_has_a_clock(priority):
    result = ticket_sla(priority, ago(minutes=1), None, None, NOW)
    assert result["reply"]["target_seconds"] == TARGETS[priority][0]
    assert result["solve"]["target_seconds"] == TARGETS[priority][1]
