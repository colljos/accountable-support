"""Database tables and engine. SQLAlchemy Core with a SQLite file."""

import os
from pathlib import Path

from sqlalchemy import (
    Boolean,
    Column,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
)
from sqlalchemy.engine import Engine

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_DB = ROOT / "data" / "support.db"

STATUSES = ["New", "Open", "Waiting on customer", "Solved"]
PRIORITIES = ["Low", "Normal", "High", "Urgent"]

metadata = MetaData()

agents = Table(
    "agents",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False),
    Column("email", String, nullable=False),
)

organizations = Table(
    "organizations",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("name", String, nullable=False, unique=True),
    Column("industry", String, nullable=False),
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("organization_id", ForeignKey("organizations.id"), nullable=False),
    Column("name", String, nullable=False),
    Column("email", String, nullable=False),
    Column("job_title", String, nullable=False),
    Column("is_main", Boolean, nullable=False, default=False),
)

# The ticket's id is its number. Timestamps are ISO 8601 strings in UTC.
tickets = Table(
    "tickets",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("subject", String, nullable=False),
    Column("contact_id", ForeignKey("contacts.id"), nullable=False),
    Column("priority", String, nullable=False),
    Column("status", String, nullable=False),
    Column("assignee_id", ForeignKey("agents.id"), nullable=True),
    Column("created_at", String, nullable=False),
    Column("first_answered_at", String, nullable=True),
    Column("solved_at", String, nullable=True),
)

# kind is "customer" (from the customer), "reply" (to the customer) or "note" (internal).
messages = Table(
    "messages",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_id", ForeignKey("tickets.id"), nullable=False, index=True),
    Column("kind", String, nullable=False),
    Column("author_name", String, nullable=False),
    Column("body", Text, nullable=False),
    Column("created_at", String, nullable=False),
)

# One row for every change of status, priority or assignee.
ticket_events = Table(
    "ticket_events",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("ticket_id", ForeignKey("tickets.id"), nullable=False, index=True),
    Column("field", String, nullable=False),
    Column("old_value", String, nullable=True),
    Column("new_value", String, nullable=True),
    Column("actor_name", String, nullable=True),
    Column("created_at", String, nullable=False),
)

# Help articles. Timestamps are ISO 8601 strings in UTC.
articles = Table(
    "articles",
    metadata,
    Column("id", Integer, primary_key=True),
    Column("title", String, nullable=False),
    Column("category", String, nullable=False),
    Column("body", Text, nullable=False),
    Column("created_at", String, nullable=False),
    Column("updated_at", String, nullable=False),
)

# Which articles are linked to which tickets.
article_tickets = Table(
    "article_tickets",
    metadata,
    Column("article_id", ForeignKey("articles.id", ondelete="CASCADE"), primary_key=True),
    Column("ticket_id", ForeignKey("tickets.id"), primary_key=True, index=True),
    Column("linked_at", String, nullable=False),
)


def db_path() -> Path:
    return Path(os.environ.get("SUPPORT_DB") or DEFAULT_DB)


def make_engine(path: Path | str | None = None) -> Engine:
    path = Path(path) if path else db_path()
    if str(path) != ":memory:":
        path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")

    @event.listens_for(engine, "connect")
    def _pragmas(dbapi_connection, _record):  # pragma: no cover - trivial
        cursor = dbapi_connection.cursor()
        cursor.execute("PRAGMA foreign_keys=ON")
        cursor.close()

    return engine


def create_tables(engine: Engine) -> None:
    metadata.create_all(engine)


# One rating per solved ticket, left by the customer on the satisfaction page.
ratings = Table(
    "ratings",
    metadata,
    Column("ticket_id", ForeignKey("tickets.id"), primary_key=True),
    Column("score", Integer, nullable=False),
    Column("comment", Text, nullable=True),
    Column("created_at", String, nullable=False),
)
