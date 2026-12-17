from sqlalchemy import func, select

from backend.db import article_tickets, articles


def new_article(client, **overrides):
    payload = {"title": "Resetting a printer", "category": "General", "body": "Switch it off and on again."}
    response = client.post("/api/articles", json={**payload, **overrides})
    assert response.status_code == 201, response.text
    return response.json()


def test_seed_has_about_fifteen_articles_with_links(client):
    data = client.get("/api/articles").json()
    assert data["total"] == 15
    assert any(a["ticket_count"] > 0 for a in data["articles"])
    assert "Bookings" in data["categories"]
    with client.app.state.engine.connect() as conn:
        assert conn.execute(select(func.count()).select_from(article_tickets)).scalar() > 5


def test_search_matches_title_and_body(client):
    by_title = client.get("/api/articles", params={"q": "double bookings"}).json()["articles"]
    assert by_title and "double" in by_title[0]["title"].lower()
    by_body = client.get("/api/articles", params={"q": "spam folder"}).json()["articles"]
    assert by_body and any("confirmation" in a["title"].lower() for a in by_body)
    assert client.get("/api/articles", params={"q": "zzzz-nothing"}).json()["articles"] == []


def test_filter_by_category(client):
    rows = client.get("/api/articles", params={"category": "Networks"}).json()["articles"]
    assert rows and all(a["category"] == "Networks" for a in rows)


def test_create_and_edit_an_article_and_it_is_kept(client):
    created = new_article(client, title="  Padded title  ")
    assert created["title"] == "Padded title"
    assert created["tickets"] == []
    changed = client.put(
        f"/api/articles/{created['id']}", json={"title": "New title", "category": "Networks", "body": "New body"}
    ).json()
    assert changed["title"] == "New title" and changed["body"] == "New body"
    assert client.get(f"/api/articles/{created['id']}").json()["category"] == "Networks"


def test_article_needs_title_category_and_body(client):
    for bad in ({"title": "  "}, {"category": ""}, {"body": " "}):
        payload = {"title": "A", "category": "General", "body": "B", **bad}
        assert client.post("/api/articles", json=payload).status_code == 422


def test_missing_article_is_404(client):
    assert client.get("/api/articles/99999").status_code == 404
    assert client.put("/api/articles/99999", json={"title": "A", "category": "B", "body": "C"}).status_code == 404
    assert client.delete("/api/articles/99999").status_code == 404


def test_link_article_to_ticket_shows_on_both_sides(client):
    article = new_article(client)
    ticket = client.get("/api/tickets").json()["tickets"][0]["number"]
    response = client.post(f"/api/tickets/{ticket}/articles", json={"article_id": article["id"]})
    assert response.status_code == 201
    assert [a["id"] for a in response.json()["articles"]] == [article["id"]]
    assert [a["id"] for a in client.get(f"/api/tickets/{ticket}/articles").json()["articles"]] == [article["id"]]
    detail = client.get(f"/api/articles/{article['id']}").json()
    assert [t["number"] for t in detail["tickets"]] == [ticket]
    assert detail["ticket_count"] == 1
    assert detail["tickets"][0]["customer"] and detail["tickets"][0]["organization"]


def test_linking_twice_keeps_one_link(client):
    article = new_article(client)
    ticket = client.get("/api/tickets").json()["tickets"][0]["number"]
    for _ in range(2):
        client.post(f"/api/tickets/{ticket}/articles", json={"article_id": article["id"]})
    assert len(client.get(f"/api/tickets/{ticket}/articles").json()["articles"]) == 1


def test_unlink_article(client):
    article = new_article(client)
    ticket = client.get("/api/tickets").json()["tickets"][0]["number"]
    client.post(f"/api/tickets/{ticket}/articles", json={"article_id": article["id"]})
    result = client.delete(f"/api/tickets/{ticket}/articles/{article['id']}").json()
    assert result["articles"] == []
    assert client.get(f"/api/articles/{article['id']}").json()["tickets"] == []


def test_link_rejects_unknown_ticket_or_article(client):
    article = new_article(client)
    assert client.post("/api/tickets/999999/articles", json={"article_id": article["id"]}).status_code == 404
    ticket = client.get("/api/tickets").json()["tickets"][0]["number"]
    assert client.post(f"/api/tickets/{ticket}/articles", json={"article_id": 99999}).status_code == 422


def test_deleting_an_article_removes_its_links(client):
    article = new_article(client)
    ticket = client.get("/api/tickets").json()["tickets"][0]["number"]
    client.post(f"/api/tickets/{ticket}/articles", json={"article_id": article["id"]})
    assert client.delete(f"/api/articles/{article['id']}").status_code == 204
    assert client.get(f"/api/tickets/{ticket}/articles").json()["articles"] == []
    with client.app.state.engine.connect() as conn:
        assert conn.execute(select(func.count()).select_from(articles).where(articles.c.id == article["id"])).scalar() == 0
