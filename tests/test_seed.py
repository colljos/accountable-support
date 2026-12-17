from datetime import datetime, timezone

from sqlalchemy import func, select

from backend import sample_content as sc
from backend.db import agents, contacts, make_engine, messages, organizations, ticket_events, tickets
from backend.seed import has_data, seed_database

NOW = datetime(2026, 6, 1, 12, 0, tzinfo=timezone.utc)


def seeded(tmp_path):
    engine = make_engine(tmp_path / "seed.db")
    seed_database(engine, now=NOW)
    return engine


def test_seed_creates_expected_volumes(tmp_path):
    engine = seeded(tmp_path)
    with engine.connect() as conn:
        count = lambda table: conn.execute(select(func.count()).select_from(table)).scalar()
        assert count(tickets) == 150
        assert count(organizations) == 24
        assert count(agents) == 4
        assert count(contacts) >= 24
        assert count(messages) > 150
        assert count(ticket_events) > 0


def test_seed_covers_every_status_and_priority(tmp_path):
    engine = seeded(tmp_path)
    with engine.connect() as conn:
        statuses = {r[0] for r in conn.execute(select(tickets.c.status).distinct())}
        priorities = {r[0] for r in conn.execute(select(tickets.c.priority).distinct())}
    assert statuses == {"New", "Open", "Waiting on customer", "Solved"}
    assert priorities == {"Low", "Normal", "High", "Urgent"}


def test_seed_dates_are_consistent_and_relative_to_now(tmp_path):
    engine = seeded(tmp_path)
    with engine.connect() as conn:
        rows = conn.execute(select(tickets)).all()
    for t in rows:
        created = datetime.fromisoformat(t.created_at)
        assert created <= NOW
        if t.status == "New":
            assert t.first_answered_at is None and t.solved_at is None
        else:
            assert created < datetime.fromisoformat(t.first_answered_at) <= NOW
        if t.status == "Solved":
            assert datetime.fromisoformat(t.first_answered_at) <= datetime.fromisoformat(t.solved_at) <= NOW
        else:
            assert t.solved_at is None
    oldest = min(datetime.fromisoformat(t.created_at) for t in rows)
    assert 60 <= (NOW - oldest).days <= 90


def test_seed_uses_the_listed_customers(tmp_path):
    engine = seeded(tmp_path)
    with engine.connect() as conn:
        names = {r[0] for r in conn.execute(select(organizations.c.name))}
        emails = [r[0] for r in conn.execute(select(contacts.c.email))]
    assert names == {org[0] for org in sc.ORGANIZATIONS}
    assert all(email.endswith(".example") for email in emails)


def test_seed_resets_existing_data(tmp_path):
    engine = seeded(tmp_path)
    with engine.begin() as conn:
        conn.execute(tickets.update().where(tickets.c.id == 1001).values(subject="Changed"))
    seed_database(engine, now=NOW)
    with engine.connect() as conn:
        assert conn.execute(select(func.count()).select_from(tickets)).scalar() == 150
        assert conn.execute(select(tickets.c.subject).where(tickets.c.id == 1001)).scalar() != "Changed"


def test_has_data(tmp_path):
    engine = make_engine(tmp_path / "empty.db")
    assert has_data(engine) is False
    seed_database(engine, now=NOW)
    assert has_data(engine) is True
