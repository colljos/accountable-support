from datetime import datetime, timedelta, timezone

from sqlalchemy import text

from backend.dashboard import build_dashboard, targets_for, week_start


def test_dashboard_counts_match_tickets(client):
    data = client.get("/api/dashboard").json()
    assert data["summary"]["tickets"] == 150
    assert sum(w["created"] for w in data["volume_by_week"]) == 150
    assert sum(w["solved"] for w in data["volume_by_week"]) == len(
        [t for t in client.get("/api/tickets").json()["tickets"] if t["solved_at"]]
    )
    weeks = [w["week"] for w in data["volume_by_week"]]
    assert weeks == sorted(weeks)
    assert all(datetime.fromisoformat(w).weekday() == 0 for w in weeks)


def test_response_times_by_priority(client):
    data = client.get("/api/dashboard").json()
    assert [r["priority"] for r in data["response_by_priority"]] == ["Low", "Normal", "High", "Urgent"]
    for row in data["response_by_priority"]:
        assert row["first_reply_hours"] is not None and row["solve_hours"] is not None
        assert row["first_reply_hours"] <= row["solve_hours"]


def test_breaches_use_the_targets(app_engine):
    now = datetime(2026, 6, 1, 12, tzinfo=timezone.utc)
    with app_engine.begin() as conn:
        conn.execute(text("DELETE FROM article_tickets"))
        conn.execute(text("DELETE FROM ratings"))
        conn.execute(text("DELETE FROM ticket_events"))
        conn.execute(text("DELETE FROM messages"))
        conn.execute(text("DELETE FROM tickets"))
        for i, (hours_to_reply, priority) in enumerate([(0.5, "Urgent"), (2, "Urgent")], start=1):
            created = now - timedelta(days=1)
            conn.execute(
                text(
                    "INSERT INTO tickets (id, subject, contact_id, priority, status, created_at, first_answered_at)"
                    " VALUES (:id, 's', 1, :p, 'Open', :c, :a)"
                ),
                dict(id=i, p=priority, c=created.isoformat(), a=(created + timedelta(hours=hours_to_reply)).isoformat()),
            )
    data = build_dashboard(app_engine, now=now)
    assert targets_for("Urgent")[0] == timedelta(hours=1)
    urgent = next(b for b in data["breaches_by_priority"] if b["priority"] == "Urgent")
    assert urgent["first_reply"] == 1  # only the reply after 2 hours
    assert urgent["solve"] == 2  # both are unsolved and past 4 hours
    assert week_start(now - timedelta(days=1)) in [w["week"] for w in data["volume_by_week"]]


def test_satisfaction_matches_the_ratings(client):
    data = client.get("/api/dashboard").json()
    rows = client.app.state.engine.connect().execute(text("SELECT score FROM ratings")).all()
    assert rows
    assert sum(w["count"] for w in data["satisfaction_by_week"]) == len(rows)
    expected = round(sum(r[0] for r in rows) / len(rows), 2)
    assert abs(data["summary"]["satisfaction_average"] - expected) < 0.05
    assert all(1 <= w["average"] <= 5 for w in data["satisfaction_by_week"])


def test_satisfaction_is_empty_without_ratings(app_engine):
    with app_engine.begin() as conn:
        conn.execute(text("DELETE FROM ratings"))
    data = build_dashboard(app_engine)
    assert data["satisfaction_by_week"] == []
    assert data["summary"]["satisfaction_average"] is None
