def get_tickets(client, **params):
    response = client.get("/api/tickets", params=params)
    assert response.status_code == 200
    return response.json()["tickets"]


def test_meta_lists_filter_options(client):
    meta = client.get("/api/meta").json()
    assert meta["statuses"] == ["New", "Open", "Waiting on customer", "Solved"]
    assert meta["priorities"] == ["Low", "Normal", "High", "Urgent"]
    assert len(meta["agents"]) == 4
    assert len(meta["organizations"]) == 24
    assert all(org["contacts"] for org in meta["organizations"])


def test_list_returns_all_tickets_newest_first(client):
    data = client.get("/api/tickets").json()
    assert data["total"] == 150
    created = [t["created_at"] for t in data["tickets"]]
    assert created == sorted(created, reverse=True)
    first = data["tickets"][0]
    assert {"number", "subject", "status", "priority", "customer", "organization", "assignee"} <= set(first)


def test_filter_by_status_and_priority(client):
    solved = get_tickets(client, status="Solved")
    assert solved and all(t["status"] == "Solved" for t in solved)
    urgent_open = get_tickets(client, status="Open", priority="Urgent")
    assert all(t["status"] == "Open" and t["priority"] == "Urgent" for t in urgent_open)


def test_filter_by_organization_and_assignee(client):
    org = client.get("/api/meta").json()["organizations"][0]
    rows = get_tickets(client, organization_id=org["id"])
    assert all(t["organization"]["id"] == org["id"] for t in rows)
    agent = client.get("/api/meta").json()["agents"][0]
    rows = get_tickets(client, assignee=agent["id"])
    assert rows and all(t["assignee"]["id"] == agent["id"] for t in rows)
    unassigned = get_tickets(client, assignee="unassigned")
    assert unassigned and all(t["assignee"] is None for t in unassigned)


def test_search_matches_subject_customer_and_organization(client):
    by_subject = get_tickets(client, q="wi-fi")
    assert by_subject and all("wi-fi" in t["subject"].lower() for t in by_subject)
    by_org = get_tickets(client, q="harbor")
    assert by_org and all("harbor" in t["organization"]["name"].lower() for t in by_org)
    by_customer = get_tickets(client, q="Sam Carter")
    assert by_customer and all(t["customer"]["name"] == "Sam Carter" for t in by_customer)
    assert get_tickets(client, q="zzzz-nothing") == []


def test_search_by_ticket_number(client):
    rows = get_tickets(client, q="#1001")
    assert [t["number"] for t in rows] == [1001]


def test_sort_by_priority_and_subject(client):
    ranks = {"Low": 0, "Normal": 1, "High": 2, "Urgent": 3}
    rows = get_tickets(client, sort="priority", direction="desc")
    values = [ranks[t["priority"]] for t in rows]
    assert values == sorted(values, reverse=True)
    rows = get_tickets(client, sort="subject", direction="asc")
    subjects = [t["subject"].lower() for t in rows]
    assert subjects == sorted(subjects)


def test_unknown_sort_is_rejected(client):
    assert client.get("/api/tickets", params={"sort": "nope"}).status_code == 422


def test_create_ticket(client):
    meta = client.get("/api/meta").json()
    contact = meta["organizations"][0]["contacts"][0]
    agent = meta["agents"][0]
    response = client.post(
        "/api/tickets",
        json={
            "subject": "  Printer jam  ",
            "description": "It jams every time.",
            "contact_id": contact["id"],
            "priority": "High",
            "assignee_id": agent["id"],
        },
    )
    assert response.status_code == 201
    ticket = response.json()
    assert ticket["number"] == 1151
    assert ticket["subject"] == "Printer jam"
    assert ticket["status"] == "New"
    assert ticket["priority"] == "High"
    assert ticket["assignee"]["id"] == agent["id"]
    assert ticket["first_answered_at"] is None
    assert get_tickets(client)[0]["number"] == 1151
    assert client.get("/api/tickets").json()["total"] == 151


def test_create_ticket_defaults_to_normal_and_unassigned(client):
    contact = client.get("/api/meta").json()["organizations"][0]["contacts"][0]
    ticket = client.post(
        "/api/tickets", json={"subject": "Hello", "description": "Hi", "contact_id": contact["id"]}
    ).json()
    assert ticket["priority"] == "Normal" and ticket["assignee"] is None


def test_create_ticket_validates_input(client):
    contact = client.get("/api/meta").json()["organizations"][0]["contacts"][0]
    base = {"subject": "A", "description": "B", "contact_id": contact["id"]}
    assert client.post("/api/tickets", json={**base, "subject": "   "}).status_code == 422
    assert client.post("/api/tickets", json={**base, "description": ""}).status_code == 422
    assert client.post("/api/tickets", json={**base, "priority": "Huge"}).status_code == 422
    assert client.post("/api/tickets", json={**base, "contact_id": 99999}).status_code == 422
    assert client.post("/api/tickets", json={**base, "assignee_id": 99999}).status_code == 422
    assert client.get("/api/tickets").json()["total"] == 150


def test_tickets_carry_their_sla_clocks(client):
    ticket = get_tickets(client)[0]
    sla = ticket["sla"]
    assert {"reply", "solve", "state"} <= set(sla)
    assert sla["reply"]["target_seconds"] == {"Urgent": 3600, "High": 14400, "Normal": 28800, "Low": 86400}[ticket["priority"]]


def test_filter_to_breached_tickets(client):
    everything = get_tickets(client)
    breached = get_tickets(client, sla="breached")
    assert breached and len(breached) < len(everything)
    assert all(t["sla"]["state"] == "breached" for t in breached)
    assert {t["number"] for t in breached} == {t["number"] for t in everything if t["sla"]["state"] == "breached"}


def test_new_ticket_starts_on_track(client):
    contact = client.get("/api/meta").json()["organizations"][0]["contacts"][0]
    ticket = client.post(
        "/api/tickets", json={"subject": "Hi", "description": "Hi", "contact_id": contact["id"], "priority": "Urgent"}
    ).json()
    assert ticket["sla"]["state"] == "ok"
    assert 3000 < ticket["sla"]["reply"]["seconds_left"] <= 3600


def test_unknown_sla_filter_is_rejected(client):
    assert client.get("/api/tickets", params={"sla": "nope"}).status_code == 422
