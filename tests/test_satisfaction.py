

def first_ticket(client, **params):
    return client.get("/api/tickets", params=params).json()["tickets"][0]


def unrated_solved(client):
    for t in client.get("/api/tickets", params={"status": "Solved"}).json()["tickets"]:
        if t["rating"] is None:
            return t
    raise AssertionError("no unrated solved ticket")


def test_seed_rates_most_solved_tickets(client):
    solved = client.get("/api/tickets", params={"status": "Solved"}).json()["tickets"]
    rated = [t for t in solved if t["rating"]]
    assert len(rated) > len(solved) * 0.6
    assert all(1 <= t["rating"]["score"] <= 5 for t in rated)
    others = client.get("/api/tickets", params={"status": "Open"}).json()["tickets"]
    assert all(t["rating"] is None for t in others)


def test_get_satisfaction_shows_link_and_state(client):
    ticket = unrated_solved(client)
    data = client.get(f"/api/satisfaction/{ticket['number']}").json()
    assert data["solved"] is True and data["rating"] is None
    assert data["link"] == f"/satisfaction/{ticket['number']}"
    assert data["customer_name"] == ticket["customer"]["name"]
    assert client.get("/api/satisfaction/99999").status_code == 404


def test_rating_a_solved_ticket_shows_on_ticket_list(client):
    ticket = unrated_solved(client)
    response = client.post(f"/api/satisfaction/{ticket['number']}", json={"score": 4, "comment": "  Good  "})
    assert response.status_code == 201
    assert response.json()["rating"]["score"] == 4
    rows = client.get("/api/tickets", params={"q": f"#{ticket['number']}"}).json()["tickets"]
    assert rows[0]["rating"]["score"] == 4 and rows[0]["rating"]["comment"] == "Good"


def test_cannot_rate_twice(client):
    ticket = unrated_solved(client)
    assert client.post(f"/api/satisfaction/{ticket['number']}", json={"score": 5}).status_code == 201
    assert client.post(f"/api/satisfaction/{ticket['number']}", json={"score": 1}).status_code == 409
    rows = client.get("/api/tickets", params={"q": f"#{ticket['number']}"}).json()["tickets"]
    assert rows[0]["rating"]["score"] == 5


def test_cannot_rate_unsolved_ticket(client):
    ticket = first_ticket(client, status="Open")
    assert client.post(f"/api/satisfaction/{ticket['number']}", json={"score": 5}).status_code == 409
    assert client.get(f"/api/satisfaction/{ticket['number']}").json()["solved"] is False


def test_score_must_be_1_to_5(client):
    ticket = unrated_solved(client)
    for score in (0, 6, "x"):
        assert client.post(f"/api/satisfaction/{ticket['number']}", json={"score": score}).status_code == 422
    assert client.post(f"/api/satisfaction/{ticket['number']}", json={"score": 3}).json()["rating"]["comment"] is None


def test_sort_by_rating(client):
    rows = client.get("/api/tickets", params={"sort": "rating", "direction": "desc"}).json()["tickets"]
    scores = [t["rating"]["score"] if t["rating"] else 0 for t in rows]
    assert scores == sorted(scores, reverse=True)
