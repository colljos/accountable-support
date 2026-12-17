"""Sample data. Run `python -m backend.seed` to reset the database to it.

Every date is worked out from today, so a fresh copy always looks current.
"""

import random
import re
import sys
from datetime import datetime, timedelta, timezone

from sqlalchemy import delete, func, select
from sqlalchemy.engine import Engine

from . import sample_content as sc
from .knowledge_seed import seed_articles
from .db import (
    agents,
    contacts,
    create_tables,
    make_engine,
    messages,
    metadata,
    organizations,
    ratings,
    ticket_events,
    tickets,
)

TICKET_COUNT = 150
FIRST_NUMBER = 1001
HISTORY_DAYS = 90
PRIORITY_WEIGHTS = {"Low": 20, "Normal": 45, "High": 25, "Urgent": 10}
# Hours allowed for the first reply, per priority (used to make some answers late).
FIRST_REPLY_HOURS = {"Urgent": 1, "High": 4, "Normal": 8, "Low": 24}
SOLVE_HOURS = {"Urgent": 4, "High": 24, "Normal": 72, "Low": 168}


def iso(moment: datetime) -> str:
    return moment.astimezone(timezone.utc).isoformat(timespec="seconds")


def slug(name: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def email_for(person: str, org_name: str) -> str:
    first_last = re.sub(r"^dr\.?\s+", "", person.lower())
    parts = re.sub(r"[^a-z ]", "", first_last.replace("á", "a").replace("ó", "o").replace("é", "e")).split()
    return f"{'.'.join(parts)}@{slug(org_name).replace('-', '')}.example"


def pick_weighted(rng: random.Random, weights: dict[str, int]) -> str:
    return rng.choices(list(weights), weights=list(weights.values()))[0]


def insert_people(conn) -> tuple[list[dict], list[dict]]:
    agent_rows = []
    for name, email in sc.AGENTS:
        agent_id = conn.execute(agents.insert().values(name=name, email=email)).inserted_primary_key[0]
        agent_rows.append({"id": agent_id, "name": name})

    org_rows = []
    for (org_name, industry, main_name, main_title), extras in zip(sc.ORGANIZATIONS, sc.EXTRA_CONTACTS):
        org_id = conn.execute(organizations.insert().values(name=org_name, industry=industry)).inserted_primary_key[0]
        people = [(main_name, main_title, True)] + [(n, t, False) for n, t in extras]
        contact_rows = []
        for person, title, is_main in people:
            contact_id = conn.execute(
                contacts.insert().values(
                    organization_id=org_id,
                    name=person,
                    email=email_for(person, org_name),
                    job_title=title,
                    is_main=is_main,
                )
            ).inserted_primary_key[0]
            contact_rows.append({"id": contact_id, "name": person, "is_main": is_main})
        org_rows.append({"id": org_id, "industry": industry, "contacts": contact_rows})
    return agent_rows, org_rows


def choose_status(rng: random.Random, age_hours: float) -> str:
    """Older tickets are mostly solved; recent ones are mostly still in progress."""
    if age_hours < 48:
        weights = {"New": 35, "Open": 40, "Waiting on customer": 15, "Solved": 10}
    elif age_hours < 24 * 14:
        weights = {"New": 4, "Open": 30, "Waiting on customer": 20, "Solved": 46}
    else:
        weights = {"New": 1, "Open": 6, "Waiting on customer": 6, "Solved": 87}
    return pick_weighted(rng, weights)


def plan_tickets(rng: random.Random, now: datetime) -> list[dict]:
    plans = []
    for _ in range(TICKET_COUNT - 8):
        age_hours = HISTORY_DAYS * 24 * rng.random() ** 1.3
        plans.append({"age_hours": max(age_hours, 0.5)})
    # Eight recent tickets placed on purpose, so some are close to a target and some are late.
    fixed = [
        ("Urgent", "New", 0.7),
        ("Urgent", "Open", 3.2),
        ("High", "New", 3.4),
        ("High", "Open", 20),
        ("Normal", "Open", 7),
        ("Normal", "New", 30),
        ("Low", "Waiting on customer", 150),
        ("Normal", "Open", 60),
    ]
    for priority, status, age in fixed:
        plans.append({"priority": priority, "status": status, "age_hours": age})
    for plan in plans:
        plan.setdefault("priority", pick_weighted(rng, PRIORITY_WEIGHTS))
        plan.setdefault("status", choose_status(rng, plan["age_hours"]))
        plan["created"] = now - timedelta(hours=plan["age_hours"])
    plans.sort(key=lambda p: p["created"])
    return plans


def seed_database(engine: Engine, now: datetime | None = None, rng_seed: int = 7) -> None:
    """Replace everything in the database with the sample data."""
    now = now or datetime.now(timezone.utc)
    rng = random.Random(rng_seed)
    create_tables(engine)
    with engine.begin() as conn:
        for table in reversed(metadata.sorted_tables):
            conn.execute(delete(table))
        agent_rows, org_rows = insert_people(conn)

        for index, plan in enumerate(plan_tickets(rng, now)):
            number = FIRST_NUMBER + index
            org = rng.choice(org_rows)
            # Customers' main contacts raise most tickets.
            contact = org["contacts"][0] if rng.random() < 0.5 else rng.choice(org["contacts"])
            category = pick_weighted(rng, sc.CATEGORY_WEIGHTS[org["industry"]])
            subject, body = rng.choice(sc.TICKET_TEXT[category])
            status, priority, created = plan["status"], plan["priority"], plan["created"]

            first_answered = solved = None
            if status != "New":
                limit = FIRST_REPLY_HOURS[priority]
                delay = timedelta(hours=limit * rng.uniform(0.05, 1.4))
                first_answered = min(created + delay, now - timedelta(minutes=2))
                if first_answered <= created:
                    first_answered = created + timedelta(minutes=1)
            if status == "Solved":
                solve_limit = SOLVE_HOURS[priority]
                solved = max(
                    first_answered + timedelta(minutes=10),
                    created + timedelta(hours=solve_limit * rng.uniform(0.1, 1.3)),
                )
                if solved > now:
                    solved = now - timedelta(minutes=1)
                    first_answered = min(first_answered, solved - timedelta(minutes=5))

            assignee = None
            if status != "New" or rng.random() < 0.3:
                assignee = rng.choice(agent_rows)

            conn.execute(
                tickets.insert().values(
                    id=number,
                    subject=subject,
                    contact_id=contact["id"],
                    priority=priority,
                    status=status,
                    assignee_id=assignee["id"] if assignee else None,
                    created_at=iso(created),
                    first_answered_at=iso(first_answered) if first_answered else None,
                    solved_at=iso(solved) if solved else None,
                )
            )
            add_conversation(conn, rng, number, contact, assignee, created, first_answered, solved, status, body, now)
            add_rating(conn, rng, number, solved, now)

        seed_articles(conn, rng, now)


def add_rating(conn, rng, number, solved, now):
    """Most solved tickets have a rating, mostly good ones."""
    if solved is None or rng.random() > 0.8:
        return
    score = rng.choices([1, 2, 3, 4, 5], weights=[4, 7, 14, 30, 45])[0]
    comment = rng.choice(sc.RATING_COMMENTS[score]) if rng.random() < 0.6 else None
    rated_at = min(solved + timedelta(hours=rng.uniform(1, 48)), now - timedelta(minutes=1))
    conn.execute(
        ratings.insert().values(ticket_id=number, score=score, comment=comment, created_at=iso(max(rated_at, solved)))
    )


def add_conversation(conn, rng, number, contact, assignee, created, first_answered, solved, status, body, now):
    agent_name = assignee["name"] if assignee else None
    rows = [dict(kind="customer", author_name=contact["name"], body=body, created_at=created)]
    events = []

    if assignee:
        assigned_at = created + timedelta(minutes=2) if not first_answered else min(first_answered, created + timedelta(minutes=2))
        events.append(dict(field="assignee", old_value=None, new_value=agent_name, actor_name=None, created_at=assigned_at))

    if first_answered:
        rows.append(dict(kind="reply", author_name=agent_name, body=rng.choice(sc.REPLY_FIRST), created_at=first_answered))
        events.append(dict(field="status", old_value="New", new_value="Open", actor_name=agent_name, created_at=first_answered))
        end = solved or now
        span = (end - first_answered).total_seconds()
        if span > 3600 and rng.random() < 0.6:
            at = first_answered + timedelta(seconds=span * rng.uniform(0.2, 0.5))
            rows.append(dict(kind="note", author_name=agent_name, body=rng.choice(sc.INTERNAL_NOTES), created_at=at))
        if span > 7200 and rng.random() < 0.7:
            at = first_answered + timedelta(seconds=span * rng.uniform(0.3, 0.5))
            rows.append(dict(kind="reply", author_name=agent_name, body=rng.choice(sc.TEAM_FOLLOWUP), created_at=at))
            events.append(dict(field="status", old_value="Open", new_value="Waiting on customer", actor_name=agent_name, created_at=at))
            back = at + timedelta(seconds=(end - at).total_seconds() * rng.uniform(0.2, 0.5))
            rows.append(dict(kind="customer", author_name=contact["name"], body=rng.choice(sc.CUSTOMER_FOLLOWUP), created_at=back))
            if status != "Waiting on customer":
                events.append(dict(field="status", old_value="Waiting on customer", new_value="Open", actor_name=agent_name, created_at=back))
            else:
                # Still waiting, so the customer has not answered yet.
                rows.pop()
        if status == "Waiting on customer" and not any(e["new_value"] == "Waiting on customer" for e in events):
            events.append(dict(field="status", old_value="Open", new_value="Waiting on customer", actor_name=agent_name, created_at=first_answered + timedelta(minutes=1)))
        if solved:
            rows.append(dict(kind="reply", author_name=agent_name, body=rng.choice(sc.REPLY_SOLVED), created_at=solved))
            events.append(dict(field="status", old_value="Open", new_value="Solved", actor_name=agent_name, created_at=solved))

    for row in rows:
        conn.execute(messages.insert().values(ticket_id=number, **{**row, "created_at": iso(row["created_at"])}))
    for event in sorted(events, key=lambda e: e["created_at"]):
        conn.execute(ticket_events.insert().values(ticket_id=number, **{**event, "created_at": iso(event["created_at"])}))


def has_data(engine: Engine) -> bool:
    create_tables(engine)
    with engine.connect() as conn:
        return (conn.execute(select(func.count()).select_from(tickets)).scalar() or 0) > 0


def main(argv: list[str]) -> int:
    engine = make_engine()
    seed_database(engine)
    with engine.connect() as conn:
        count = conn.execute(select(func.count()).select_from(tickets)).scalar()
    print(f"Database reset with {count} sample tickets.")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
