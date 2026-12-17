"""Customer satisfaction: the rating a customer leaves on a solved ticket."""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import select
from sqlalchemy.engine import Engine
from sqlalchemy.exc import IntegrityError

from .db import contacts, organizations, ratings, tickets


class NewRating(BaseModel):
    score: int = Field(ge=1, le=5)
    comment: str | None = Field(default=None, max_length=2000)

    @field_validator("comment")
    @classmethod
    def tidy(cls, value: str | None) -> str | None:
        value = (value or "").strip()
        return value or None


def satisfaction_path(number: int) -> str:
    return f"/satisfaction/{number}"


def satisfaction_router(engine: Engine) -> APIRouter:
    router = APIRouter(prefix="/api")

    def load(conn, number: int) -> dict:
        row = conn.execute(
            select(
                tickets.c.id,
                tickets.c.subject,
                tickets.c.status,
                tickets.c.solved_at,
                contacts.c.name.label("customer_name"),
                organizations.c.name.label("organization_name"),
            )
            .select_from(
                tickets.join(contacts, tickets.c.contact_id == contacts.c.id).join(
                    organizations, contacts.c.organization_id == organizations.c.id
                )
            )
            .where(tickets.c.id == number)
        ).first()
        if row is None:
            raise HTTPException(404, "That ticket does not exist")
        rating = conn.execute(select(ratings).where(ratings.c.ticket_id == number)).first()
        return {
            "number": row.id,
            "subject": row.subject,
            "status": row.status,
            "solved": row.status == "Solved",
            "solved_at": row.solved_at,
            "customer_name": row.customer_name,
            "organization_name": row.organization_name,
            "link": satisfaction_path(row.id),
            "rating": {"score": rating.score, "comment": rating.comment, "created_at": rating.created_at}
            if rating
            else None,
        }

    # Used by the satisfaction page and by the ticket page.
    @router.get("/satisfaction/{number}")
    def get_satisfaction(number: int):
        with engine.connect() as conn:
            return load(conn, number)

    @router.post("/satisfaction/{number}", status_code=201)
    def rate(number: int, body: NewRating):
        now = datetime.now(timezone.utc).isoformat(timespec="seconds")
        with engine.begin() as conn:
            info = load(conn, number)
            if not info["solved"]:
                raise HTTPException(409, "This ticket is not solved yet, so it can't be rated")
            if info["rating"]:
                raise HTTPException(409, "This ticket has already been rated")
            try:
                conn.execute(
                    ratings.insert().values(ticket_id=number, score=body.score, comment=body.comment, created_at=now)
                )
            except IntegrityError:  # pragma: no cover - two ratings at once
                raise HTTPException(409, "This ticket has already been rated")
            return load(conn, number)

    return router
