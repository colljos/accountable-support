import pytest


def find(client, **params):
    return client.get("/api/tickets", params=params).json()["tickets"]


def new_ticket(client, assignee_id=None):
    contact = client.get("/api/meta").json()["organizations"][0]["contacts"][0]
    response = client.post(
        "/api/tickets",
        json={"subject": "Printer jam", "description": "It jams.", "contact_id": contact["id"], "assignee_id": assignee_id},
    )
    assert response.status_code == 201
    return response.json()["number"]


def agent_id(client):
    return client.get("/api/meta").json()["agents"][0]["id"]


def test_detail_has_oldest_first_timeline(client):
    number = find(client, status="Solved")[0]["number"]
    data = client.get(f"/api/tickets/{number}").json()
    assert data["number"] == number
    times = [item["created_at"] for item in data["timeline"]]
    assert times == sorted(times)
    assert data["timeline"][0]["type"] == "customer"
    kinds = {item["type"] for item in data["timeline"]}
    assert {"customer", "reply", "change"} <= kinds


def test_unknown_ticket_is_404(client):
    assert client.get("/api/tickets/9999999").status_code == 404
    assert client.post("/api/tickets/9999999/messages", json={"kind": "note", "body": "x"}).status_code == 404
    assert client.patch("/api/tickets/9999999", json={"status": "Open"}).status_code == 404


def test_first_reply_sets_first_answered_and_opens(client):
    number = new_ticket(client, agent_id(client))
    assert client.get(f"/api/tickets/{number}").json()["first_answered_at"] is None
    data = client.post(f"/api/tickets/{number}/messages", json={"kind": "reply", "body": "On it."}).json()
    assert data["first_answered_at"] is not None
    assert data["status"] == "Open"
    first = data["first_answered_at"]
    assert data["timeline"][-1]["type"] == "change"
    reply = next(i for i in data["timeline"] if i["type"] == "reply")
    assert reply["author"] == data["assignee"]["name"]
    again = client.post(f"/api/tickets/{number}/messages", json={"kind": "reply", "body": "More."}).json()
    assert again["first_answered_at"] == first


def test_note_does_not_set_first_answered(client):
    number = new_ticket(client, agent_id(client))
    data = client.post(f"/api/tickets/{number}/messages", json={"kind": "note", "body": "Check logs"}).json()
    assert data["first_answered_at"] is None
    assert data["status"] == "New"
    assert data["timeline"][-1]["type"] == "note"


def test_reply_needs_an_assignee(client):
    number = new_ticket(client)
    response = client.post(f"/api/tickets/{number}/messages", json={"kind": "reply", "body": "Hi"})
    assert response.status_code == 422
    customer = client.post(f"/api/tickets/{number}/messages", json={"kind": "customer", "body": "Hello?"})
    assert customer.status_code == 201


def test_customer_answer_reopens_waiting_ticket(client):
    number = find(client, status="Waiting on customer")[0]["number"]
    data = client.post(f"/api/tickets/{number}/messages", json={"kind": "customer", "body": "Done."}).json()
    assert data["status"] == "Open"
    last_message = [i for i in data["timeline"] if i["type"] == "customer"][-1]
    assert last_message["author"] == data["customer"]["name"]


def test_blank_message_rejected(client):
    number = new_ticket(client, agent_id(client))
    assert client.post(f"/api/tickets/{number}/messages", json={"kind": "note", "body": "   "}).status_code == 422
    assert client.post(f"/api/tickets/{number}/messages", json={"kind": "bogus", "body": "x"}).status_code == 422


def test_changes_are_logged(client):
    number = new_ticket(client, agent_id(client))
    agents = client.get("/api/meta").json()["agents"]
    data = client.patch(
        f"/api/tickets/{number}", json={"priority": "Urgent", "assignee_id": agents[1]["id"], "status": "Solved"}
    ).json()
    assert data["priority"] == "Urgent" and data["status"] == "Solved"
    assert data["assignee"]["id"] == agents[1]["id"]
    assert data["solved_at"] is not None
    fields = {c["field"]: c for c in data["timeline"] if c["type"] == "change"}
    assert fields["priority"]["old_value"] == "Normal" and fields["priority"]["new_value"] == "Urgent"
    assert fields["assignee"]["new_value"] == agents[1]["name"]
    assert fields["status"]["new_value"] == "Solved"
    reopened = client.patch(f"/api/tickets/{number}", json={"status": "Open"}).json()
    assert reopened["solved_at"] is None


def test_unchanged_values_log_nothing_and_unassign_works(client):
    number = new_ticket(client, agent_id(client))
    before = len(client.get(f"/api/tickets/{number}").json()["timeline"])
    data = client.patch(f"/api/tickets/{number}", json={"priority": "Normal", "status": "New"}).json()
    assert len(data["timeline"]) == before
    data = client.patch(f"/api/tickets/{number}", json={"assignee_id": None}).json()
    assert data["assignee"] is None
    assert client.patch(f"/api/tickets/{number}", json={"assignee_id": 99999}).status_code == 422
    assert client.patch(f"/api/tickets/{number}", json={"status": "Nope"}).status_code == 422
