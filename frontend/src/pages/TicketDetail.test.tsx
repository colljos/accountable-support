import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import type { Meta, TicketDetail as Detail } from "../api";
import TicketDetail from "./TicketDetail";

const meta: Meta = {
  statuses: ["New", "Open", "Waiting on customer", "Solved"],
  priorities: ["Low", "Normal", "High", "Urgent"],
  agents: [{ id: 1, name: "Devon Rao" }],
  organizations: [],
};

let ticket: Detail;
let calls: { method: string; url: string; body?: unknown }[];

function base(overrides: Partial<Detail> = {}): Detail {
  return {
    id: 1001,
    number: 1001,
    subject: "Double bookings on Saturday",
    status: "Open",
    priority: "High",
    created_at: "2026-06-01T09:00:00+00:00",
    first_answered_at: null,
    solved_at: null,
    sla: {
      reply: { target_seconds: 14400, due_at: "2026-06-01T13:00:00+00:00", done_at: null, seconds_left: -1, state: "breached" },
      solve: { target_seconds: 86400, due_at: "2026-06-02T09:00:00+00:00", done_at: null, seconds_left: -1, state: "breached" },
      state: "breached",
    },
    customer: { id: 100, name: "Sam Carter", email: "sam@harborpine.example" },
    organization: { id: 10, name: "Harbor & Pine" },
    assignee: { id: 1, name: "Devon Rao" },
    rating: null,
    timeline: [
      { type: "customer", id: "m1", author: "Sam Carter", body: "Two guests got the same room.", created_at: "2026-06-01T09:00:00+00:00" },
      { type: "note", id: "m2", author: "Devon Rao", body: "Looks like a sync issue.", created_at: "2026-06-01T09:30:00+00:00" },
      { type: "change", id: "e1", field: "priority", old_value: "Normal", new_value: "High", actor: "Devon Rao", created_at: "2026-06-01T09:31:00+00:00" },
    ],
    ...overrides,
  };
}

beforeEach(() => {
  calls = [];
  ticket = base();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      const method = init?.method ?? "GET";
      const body = init?.body ? JSON.parse(init.body as string) : undefined;
      calls.push({ method, url, body });
      if (url === "/api/meta") return Response.json(meta);
      if (url.startsWith("/api/satisfaction/")) {
        return Response.json({
          number: 1001, subject: "x", status: ticket.status, solved: ticket.status === "Solved", solved_at: null,
          customer_name: "Sam Carter", organization_name: "Harbor & Pine", link: "/satisfaction/1001", rating: null,
        });
      }
      if (method === "POST") {
        ticket = {
          ...ticket,
          timeline: [
            ...ticket.timeline,
            { type: body.kind, id: "m9", author: "Devon Rao", body: body.body, created_at: "2026-06-01T10:00:00+00:00" },
          ],
        };
      }
      if (method === "PATCH") ticket = { ...ticket, ...body };
      return Response.json(ticket);
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

function renderDetail() {
  return render(
    <MemoryRouter initialEntries={["/tickets/1001"]}>
      <Routes>
        <Route path="/tickets/:number" element={<TicketDetail />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("TicketDetail", () => {
  it("shows the conversation with notes and changes marked", async () => {
    renderDetail();
    expect(await screen.findByText("Two guests got the same room.")).toBeInTheDocument();
    const list = screen.getByRole("list", { name: "Conversation" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByTestId("timeline-note")).toHaveTextContent("Internal note");
    expect(screen.getByTestId("timeline-change")).toHaveTextContent("changed priority from Normal to High");
  });

  it("sends a reply and clears the box", async () => {
    const user = userEvent.setup();
    renderDetail();
    await screen.findByText("Two guests got the same room.");
    await user.type(screen.getByRole("textbox"), "We are looking into it.");
    await user.click(screen.getByRole("button", { name: "Send reply" }));
    expect(await screen.findByText("We are looking into it.")).toBeInTheDocument();
    expect(calls.find((c) => c.method === "POST")).toMatchObject({
      url: "/api/tickets/1001/messages",
      body: { kind: "reply", body: "We are looking into it." },
    });
    expect(screen.getByRole("textbox")).toHaveValue("");
  });

  it("adds an internal note from the note tab", async () => {
    const user = userEvent.setup();
    renderDetail();
    await screen.findByText("Two guests got the same room.");
    await user.click(screen.getByRole("tab", { name: "Internal note" }));
    await user.type(screen.getByRole("textbox"), "Ask the vendor");
    await user.click(screen.getByRole("button", { name: "Add note" }));
    await screen.findByText("Ask the vendor");
    expect(calls.find((c) => c.method === "POST")?.body).toMatchObject({ kind: "note" });
  });

  it("changes status, priority and assignee", async () => {
    const user = userEvent.setup();
    renderDetail();
    await screen.findByText("Two guests got the same room.");
    await user.selectOptions(screen.getByLabelText("Status"), "Solved");
    await user.selectOptions(screen.getByLabelText("Priority"), "Urgent");
    await user.selectOptions(screen.getByLabelText("Assignee"), "Unassigned");
    const patches = calls.filter((c) => c.method === "PATCH").map((c) => c.body);
    expect(patches).toEqual([{ status: "Solved" }, { priority: "Urgent" }, { assignee_id: null }]);
  });

  it("will not take a reply while nobody is assigned", async () => {
    ticket = base({ assignee: null });
    renderDetail();
    await screen.findByText("Two guests got the same room.");
    expect(screen.getByRole("button", { name: "Send reply" })).toBeDisabled();
  });

  it("shows the SLA clocks for the ticket", async () => {
    renderDetail();
    const summary = await screen.findByTestId("sla-summary");
    expect(within(summary).getByText("Reply")).toBeInTheDocument();
    expect(within(summary).getByText("Solve")).toBeInTheDocument();
  });

  it("shows the satisfaction link on a solved ticket only", async () => {
    ticket = { ...ticket, status: "Solved" };
    renderDetail();
    expect(await screen.findByRole("link", { name: /satisfaction\/1001/ })).toBeInTheDocument();
  });

  it("has no satisfaction panel on an open ticket", async () => {
    renderDetail();
    await screen.findByRole("heading", { name: ticket.subject });
    expect(screen.queryByLabelText("Customer satisfaction")).toBeNull();
  });
});
