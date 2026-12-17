"""The knowledge base API: articles, and the links between articles and tickets."""

from datetime import datetime, timezone

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, field_validator
from sqlalchemy import func, or_, select
from sqlalchemy.engine import Engine

from .db import article_tickets, articles, contacts, organizations, tickets
from .knowledge_seed import CATEGORIES


class ArticleInput(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    category: str = Field(min_length=1, max_length=60)
    body: str = Field(min_length=1, max_length=20000)

    @field_validator("title", "category", "body")
    @classmethod
    def not_blank(cls, value: str) -> str:
        value = value.strip()
        if not value:
            raise ValueError("must not be blank")
        return value


class LinkInput(BaseModel):
    article_id: int


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def snippet(body: str, length: int = 160) -> str:
    text = " ".join(body.split())
    return text if len(text) <= length else text[: length - 1].rstrip() + "…"


def create_knowledge_router(engine: Engine) -> APIRouter:
    router = APIRouter(prefix="/api")

    def article_json(row, ticket_count: int = 0) -> dict:
        return {
            "id": row.id,
            "title": row.title,
            "category": row.category,
            "snippet": snippet(row.body),
            "created_at": row.created_at,
            "updated_at": row.updated_at,
            "ticket_count": ticket_count,
        }

    def counts(conn) -> dict[int, int]:
        rows = conn.execute(
            select(article_tickets.c.article_id, func.count()).group_by(article_tickets.c.article_id)
        ).all()
        return {article_id: n for article_id, n in rows}

    def linked_tickets(conn, article_id: int) -> list[dict]:
        rows = conn.execute(
            select(
                tickets.c.id,
                tickets.c.subject,
                tickets.c.status,
                tickets.c.priority,
                contacts.c.name.label("customer_name"),
                organizations.c.name.label("organization_name"),
            )
            .select_from(
                article_tickets.join(tickets, article_tickets.c.ticket_id == tickets.c.id)
                .join(contacts, tickets.c.contact_id == contacts.c.id)
                .join(organizations, contacts.c.organization_id == organizations.c.id)
            )
            .where(article_tickets.c.article_id == article_id)
            .order_by(tickets.c.id.desc())
        ).all()
        return [
            {
                "number": r.id,
                "subject": r.subject,
                "status": r.status,
                "priority": r.priority,
                "customer": r.customer_name,
                "organization": r.organization_name,
            }
            for r in rows
        ]

    def full_article(conn, article_id: int) -> dict:
        row = conn.execute(select(articles).where(articles.c.id == article_id)).first()
        if row is None:
            raise HTTPException(404, "That article does not exist")
        found = linked_tickets(conn, article_id)
        return {**article_json(row, len(found)), "body": row.body, "tickets": found}

    @router.get("/articles")
    def list_articles(q: str = "", category: str | None = None):
        query = select(articles)
        text = q.strip()
        if text:
            like = f"%{text.replace('%', '').replace('_', '')}%"
            query = query.where(or_(articles.c.title.like(like), articles.c.body.like(like)))
        if category:
            query = query.where(articles.c.category == category)
        # Title matches first, then the most recently edited.
        title_first = (articles.c.title.like(f"%{text}%") if text else articles.c.id.is_(None)).desc()
        query = query.order_by(title_first, articles.c.updated_at.desc(), articles.c.id.desc())
        with engine.connect() as conn:
            rows = conn.execute(query).all()
            by_article = counts(conn)
            used = [r[0] for r in conn.execute(select(articles.c.category).distinct().order_by(articles.c.category))]
        return {
            "articles": [article_json(r, by_article.get(r.id, 0)) for r in rows],
            "total": len(rows),
            "categories": sorted(set(CATEGORIES) | set(used)),
        }

    @router.get("/articles/{article_id}")
    def get_article(article_id: int):
        with engine.connect() as conn:
            return full_article(conn, article_id)

    @router.post("/articles", status_code=201)
    def create_article(body: ArticleInput):
        stamp = now_iso()
        with engine.begin() as conn:
            new_id = conn.execute(
                articles.insert().values(**body.model_dump(), created_at=stamp, updated_at=stamp)
            ).inserted_primary_key[0]
            return full_article(conn, new_id)

    @router.put("/articles/{article_id}")
    def update_article(article_id: int, body: ArticleInput):
        with engine.begin() as conn:
            result = conn.execute(
                articles.update().where(articles.c.id == article_id).values(**body.model_dump(), updated_at=now_iso())
            )
            if result.rowcount == 0:
                raise HTTPException(404, "That article does not exist")
            return full_article(conn, article_id)

    @router.delete("/articles/{article_id}", status_code=204)
    def delete_article(article_id: int):
        with engine.begin() as conn:
            conn.execute(article_tickets.delete().where(article_tickets.c.article_id == article_id))
            result = conn.execute(articles.delete().where(articles.c.id == article_id))
            if result.rowcount == 0:
                raise HTTPException(404, "That article does not exist")

    # Linking an article to a ticket. The ticket page uses these.

    def require_ticket(conn, ticket_id: int) -> None:
        if conn.execute(select(tickets.c.id).where(tickets.c.id == ticket_id)).first() is None:
            raise HTTPException(404, "That ticket does not exist")

    def ticket_articles(conn, ticket_id: int) -> list[dict]:
        rows = conn.execute(
            select(articles)
            .select_from(article_tickets.join(articles, article_tickets.c.article_id == articles.c.id))
            .where(article_tickets.c.ticket_id == ticket_id)
            .order_by(article_tickets.c.linked_at, articles.c.id)
        ).all()
        return [article_json(r) for r in rows]

    @router.get("/tickets/{ticket_id}/articles")
    def get_ticket_articles(ticket_id: int):
        with engine.connect() as conn:
            require_ticket(conn, ticket_id)
            return {"articles": ticket_articles(conn, ticket_id)}

    @router.post("/tickets/{ticket_id}/articles", status_code=201)
    def link_article(ticket_id: int, body: LinkInput):
        with engine.begin() as conn:
            require_ticket(conn, ticket_id)
            if conn.execute(select(articles.c.id).where(articles.c.id == body.article_id)).first() is None:
                raise HTTPException(422, "That article does not exist")
            already = conn.execute(
                select(article_tickets.c.article_id).where(
                    article_tickets.c.article_id == body.article_id, article_tickets.c.ticket_id == ticket_id
                )
            ).first()
            if already is None:
                conn.execute(
                    article_tickets.insert().values(
                        article_id=body.article_id, ticket_id=ticket_id, linked_at=now_iso()
                    )
                )
            return {"articles": ticket_articles(conn, ticket_id)}

    @router.delete("/tickets/{ticket_id}/articles/{article_id}")
    def unlink_article(ticket_id: int, article_id: int):
        with engine.begin() as conn:
            require_ticket(conn, ticket_id)
            conn.execute(
                article_tickets.delete().where(
                    article_tickets.c.article_id == article_id, article_tickets.c.ticket_id == ticket_id
                )
            )
            return {"articles": ticket_articles(conn, ticket_id)}

    return router
