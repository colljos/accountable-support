"""The JSON API."""

from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal

from fastapi import FastAPI, HTTPException, Query
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import case, func, or_, select
from sqlalchemy.engine import Engine

from .db import (
    PRIORITIES,
    STATUSES,
    agents,
    contacts,
    create_tables,
    make_engine,
    messages,
    organizations,
    ratings,
    ticket_events,
    tickets,
)
from .dashboard import build_dashboard
from .knowledge import create_knowledge_router
from .satisfaction import satisfaction_router
from .seed import has_data, seed_database
from .sla import ticket_sla

PRIORITY_RANK = case(
    *[(tickets.c.priority == name, rank) for rank, name in enumerate(PRIORITIES)], else_=-1
)
STATUS_RANK = case(*[(tickets.c.status == name, rank) for rank, name in enumerate(STATUSES)], else_=-1)

SORT_COLUMNS = {
    "number": tickets.c.id,
    "subject": func.lower(tickets.c.subject),
    "customer": func.lower(contacts.c.name),
    "organization": func.lower(organizations.c.name),
    "priority": PRIORITY_RANK,
    "status": STATUS_RANK,
    "assignee": func.lower(func.coalesce(agents.c.name, "")),
    "created": tickets.c.created_at,
    "rating": func.coalesce(ratings.c.score, 0),
}


class NewTicket(BaseModel):
    subject: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=10000)
    contact_id: int
    priority: Literal["Low", "Normal", "High", "Urgent"] = "Normal"
    assignee_id: int | None = None

    @field_validator("subject", "description")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class NewMessage(BaseModel):
    kind: Literal["reply", "note", "customer"]
    body: str = Field(min_length=1, max_length=10000)

    @field_validator("body")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class TicketChanges(BaseModel):
    status: Literal["New", "Open", "Waiting on customer", "Solved"] | None = None
    priority: Literal["Low", "Normal", "High", "Urgent"] | None = None
    assignee_id: int | None = None  # only applied when sent, so null means unassign


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def create_app(db_file: Path | str | None = None) -> FastAPI:
    engine: Engine = make_engine(db_file)

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        create_tables(engine)
        if not has_data(engine):
            seed_database(engine)
        yield

    app = FastAPI(title="Accountable Support", lifespan=lifespan)
    app.state.engine = engine

    ticket_query = (
        select(
            tickets,
            contacts.c.name.label("customer_name"),
            contacts.c.email.label("customer_email"),
            organizations.c.id.label("organization_id"),
            organizations.c.name.label("organization_name"),
            agents.c.name.label("assignee_name"),
            ratings.c.score.label("rating_score"),
            ratings.c.comment.label("rating_comment"),
            ratings.c.created_at.label("rating_created_at"),
        )
        .select_from(
            tickets.join(contacts, tickets.c.contact_id == contacts.c.id)
            .join(organizations, contacts.c.organization_id == organizations.c.id)
            .outerjoin(agents, tickets.c.assignee_id == agents.c.id)
            .outerjoin(ratings, ratings.c.ticket_id == tickets.c.id)
        )
    )

    def ticket_json(row, now: datetime | None = None) -> dict:
        now = now or datetime.now(timezone.utc)
        return {
            "id": row.id,
            "number": row.id,
            "subject": row.subject,
            "status": row.status,
            "priority": row.priority,
            "created_at": row.created_at,
            "first_answered_at": row.first_answered_at,
            "solved_at": row.solved_at,
            "sla": ticket_sla(row.priority, row.created_at, row.first_answered_at, row.solved_at, now),
            "customer": {"id": row.contact_id, "name": row.customer_name, "email": row.customer_email},
            "organization": {"id": row.organization_id, "name": row.organization_name},
            "assignee": {"id": row.assignee_id, "name": row.assignee_name} if row.assignee_id else None,
            "rating": {
                "score": row.rating_score,
                "comment": row.rating_comment,
                "created_at": row.rating_created_at,
            }
            if row.rating_score is not None
            else None,
        }

    @app.get("/api/health")
    def health():
        return {"ok": True}

    @app.get("/api/meta")
    def meta():
        with engine.connect() as conn:
            org_rows = conn.execute(select(organizations).order_by(func.lower(organizations.c.name))).all()
            contact_rows = conn.execute(
                select(contacts).order_by(contacts.c.is_main.desc(), func.lower(contacts.c.name))
            ).all()
            agent_rows = conn.execute(select(agents).order_by(agents.c.name)).all()
        return {
            "statuses": STATUSES,
            "priorities": PRIORITIES,
            "agents": [{"id": a.id, "name": a.name} for a in agent_rows],
            "organizations": [
                {
                    "id": o.id,
                    "name": o.name,
                    "industry": o.industry,
                    "contacts": [
                        {"id": c.id, "name": c.name, "job_title": c.job_title, "email": c.email}
                        for c in contact_rows
                        if c.organization_id == o.id
                    ],
                }
                for o in org_rows
            ],
        }

    @app.get("/api/dashboard")
    def dashboard():
        return build_dashboard(engine)

    @app.get("/api/tickets")
    def list_tickets(
        q: str = "",
        status: str | None = None,
        priority: str | None = None,
        organization_id: int | None = None,
        assignee: str | None = Query(None, description="An agent id, or 'unassigned'"),
        sla: Literal["breached", "due_soon"] | None = Query(None, description="Only tickets with this SLA state"),
        sort: str = "created",
        direction: Literal["asc", "desc"] = "desc",
    ):
        if sort not in SORT_COLUMNS:
            raise HTTPException(422, f"sort must be one of {', '.join(SORT_COLUMNS)}")
        query = ticket_query
        text = q.strip()
        if text:
            like = f"%{text.replace('%', '').replace('_', '')}%"
            clauses = [
                tickets.c.subject.like(like),
                contacts.c.name.like(like),
                organizations.c.name.like(like),
            ]
            if text.lstrip("#").isdigit():
                clauses.append(tickets.c.id == int(text.lstrip("#")))
            query = query.where(or_(*clauses))
        if status:
            query = query.where(tickets.c.status == status)
        if priority:
            query = query.where(tickets.c.priority == priority)
        if organization_id:
            query = query.where(organizations.c.id == organization_id)
        if assignee == "unassigned":
            query = query.where(tickets.c.assignee_id.is_(None))
        elif assignee:
            try:
                query = query.where(tickets.c.assignee_id == int(assignee))
            except ValueError:
                raise HTTPException(422, "assignee must be an agent id or 'unassigned'")
        column = SORT_COLUMNS[sort]
        ordered = column.asc() if direction == "asc" else column.desc()
        query = query.order_by(ordered, tickets.c.id.desc())
        with engine.connect() as conn:
            rows = conn.execute(query).all()
        now = datetime.now(timezone.utc)
        result = [ticket_json(r, now) for r in rows]
        if sla:
            result = [t for t in result if t["sla"]["state"] == sla]
        return {"tickets": result, "total": len(result)}

    @app.post("/api/tickets", status_code=201)
    def create_ticket(body: NewTicket):
        now = datetime.now(timezone.utc).isoformat(timespec="seconds")
        with engine.begin() as conn:
            contact = conn.execute(select(contacts).where(contacts.c.id == body.contact_id)).first()
            if contact is None:
                raise HTTPException(422, "That customer does not exist")
            if body.assignee_id is not None:
                if conn.execute(select(agents.c.id).where(agents.c.id == body.assignee_id)).first() is None:
                    raise HTTPException(422, "That assignee does not exist")
            number = (conn.execute(select(func.max(tickets.c.id))).scalar() or 1000) + 1
            conn.execute(
                tickets.insert().values(
                    id=number,
                    subject=body.subject,
                    contact_id=body.contact_id,
                    priority=body.priority,
                    status="New",
                    assignee_id=body.assignee_id,
                    created_at=now,
                )
            )
            conn.execute(
                messages.insert().values(
                    ticket_id=number,
                    kind="customer",
                    author_name=contact.name,
                    body=body.description,
                    created_at=now,
                )
            )
            row = conn.execute(ticket_query.where(tickets.c.id == number)).one()
        return ticket_json(row)

    app.include_router(create_knowledge_router(engine))

    def load_ticket(conn, number: int):
        row = conn.execute(ticket_query.where(tickets.c.id == number)).first()
        if row is None:
            raise HTTPException(404, "That ticket does not exist")
        return row

    def log_event(conn, number, field, old, new, actor, at):
        conn.execute(
            ticket_events.insert().values(
                ticket_id=number, field=field, old_value=old, new_value=new, actor_name=actor, created_at=at
            )
        )

    def apply_status(conn, row, new_status: str, actor: str | None, at: str) -> None:
        if new_status == row.status:
            return
        values = {"status": new_status}
        if new_status == "Solved":
            values["solved_at"] = at
        elif row.status == "Solved":
            values["solved_at"] = None
        conn.execute(tickets.update().where(tickets.c.id == row.id).values(**values))
        log_event(conn, row.id, "status", row.status, new_status, actor, at)

    @app.get("/api/tickets/{number}")
    def get_ticket(number: int):
        with engine.connect() as conn:
            row = load_ticket(conn, number)
            message_rows = conn.execute(select(messages).where(messages.c.ticket_id == number)).all()
            event_rows = conn.execute(select(ticket_events).where(ticket_events.c.ticket_id == number)).all()
        timeline = [
            {"type": m.kind, "id": f"m{m.id}", "author": m.author_name, "body": m.body, "created_at": m.created_at}
            for m in message_rows
        ] + [
            {
                "type": "change",
                "id": f"e{e.id}",
                "field": e.field,
                "old_value": e.old_value,
                "new_value": e.new_value,
                "actor": e.actor_name,
                "created_at": e.created_at,
            }
            for e in event_rows
        ]
        order = {"customer": 0, "reply": 1, "note": 1, "change": 2}
        timeline.sort(key=lambda item: (item["created_at"], order[item["type"]], item["id"]))
        return {**ticket_json(row), "timeline": timeline}

    @app.post("/api/tickets/{number}/messages", status_code=201)
    def add_message(number: int, body: NewMessage):
        at = now_iso()
        with engine.begin() as conn:
            row = load_ticket(conn, number)
            if body.kind == "customer":
                author = row.customer_name
            elif row.assignee_name is None:
                raise HTTPException(422, "Assign the ticket to someone before replying or adding a note")
            else:
                author = row.assignee_name
            conn.execute(
                messages.insert().values(
                    ticket_id=number, kind=body.kind, author_name=author, body=body.body, created_at=at
                )
            )
            if body.kind == "reply":
                if row.first_answered_at is None:
                    conn.execute(tickets.update().where(tickets.c.id == number).values(first_answered_at=at))
                if row.status == "New":
                    apply_status(conn, row, "Open", author, at)
            elif body.kind == "customer" and row.status == "Waiting on customer":
                apply_status(conn, row, "Open", None, at)
        return get_ticket(number)

    @app.patch("/api/tickets/{number}")
    def update_ticket(number: int, body: TicketChanges):
        at = now_iso()
        sent = body.model_fields_set
        with engine.begin() as conn:
            row = load_ticket(conn, number)
            actor = row.assignee_name
            if "assignee_id" in sent and body.assignee_id != row.assignee_id:
                new_name = None
                if body.assignee_id is not None:
                    agent = conn.execute(select(agents).where(agents.c.id == body.assignee_id)).first()
                    if agent is None:
                        raise HTTPException(422, "That assignee does not exist")
                    new_name = agent.name
                conn.execute(tickets.update().where(tickets.c.id == number).values(assignee_id=body.assignee_id))
                log_event(conn, number, "assignee", row.assignee_name, new_name, actor, at)
            if body.priority and body.priority != row.priority:
                conn.execute(tickets.update().where(tickets.c.id == number).values(priority=body.priority))
                log_event(conn, number, "priority", row.priority, body.priority, actor, at)
            if body.status:
                apply_status(conn, row, body.status, actor, at)
        return get_ticket(number)

    app.include_router(satisfaction_router(engine))
    return app


app = create_app()
