import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import type { Meta, Ticket } from "../api";
import TicketList from "./TicketList";

const meta: Meta = {
  statuses: ["New", "Open", "Waiting on customer", "Solved"],
  priorities: ["Low", "Normal", "High", "Urgent"],
  agents: [{ id: 1, name: "Devon Rao" }],
  organizations: [
    {
      id: 10,
      name: "Harbor & Pine",
      industry: "Hospitality",
      contacts: [
        { id: 100, name: "Sam Carter", job_title: "Owner", email: "sam.carter@harborpine.example" },
        { id: 101, name: "Lucy Marden", job_title: "Bookings Lead", email: "lucy.marden@harborpine.example" },
      ],
    },
  ],
};

function ticket(overrides: Partial<Ticket> = {}): Ticket {
  return {
    id: 1001,
    number: 1001,
    subject: "Double bookings on Saturday",
    status: "Open",
    priority: "High",
    created_at: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
    first_answered_at: null,
    solved_at: null,
    sla: {
      reply: { target_seconds: 14400, due_at: new Date(Date.now() + 3600e3).toISOString(), done_at: null, seconds_left: 3600, state: "due_soon" },
      solve: { target_seconds: 86400, due_at: new Date(Date.now() + 21 * 3600e3).toISOString(), done_at: null, seconds_left: 75600, state: "on_track" },
      state: "due_soon",
    },
    customer: { id: 100, name: "Sam Carter", email: "sam.carter@harborpine.example" },
    organization: { id: 10, name: "Harbor & Pine" },
    assignee: { id: 1, name: "Devon Rao" },
    rating: null,
    ...overrides,
  };
}

let calls: string[];
let tickets: Ticket[];

beforeEach(() => {
  calls = [];
  tickets = [ticket(), ticket({ id: 1002, number: 1002, subject: "Printer offline", assignee: null })];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url === "/api/meta") return Response.json(meta);
      if (init?.method === "POST") {
        const created = ticket({ id: 1003, number: 1003, subject: JSON.parse(init.body as string).subject });
        tickets = [created, ...tickets];
        return Response.json(created, { status: 201 });
      }
      return Response.json({ tickets, total: tickets.length });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

function renderList(path = "/tickets") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <TicketList />
    </MemoryRouter>,
  );
}

describe("TicketList", () => {
  it("shows tickets with customer, badges and assignee", async () => {
    renderList();
    const rows = await screen.findAllByTestId("ticket-row");
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getByText("#1001")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Sam Carter")).toBeInTheDocument();
    expect(within(rows[0]).getByText("Harbor & Pine")).toBeInTheDocument();
    expect(within(rows[0]).getByText("High")).toBeInTheDocument();
    expect(within(rows[1]).getByText("Unassigned")).toBeInTheDocument();
    expect(screen.getByText("2 tickets")).toBeInTheDocument();
  });

  it("shows the rating of a rated ticket", async () => {
    tickets = [ticket({ rating: { score: 4, comment: "Quick fix", created_at: new Date().toISOString() } }), ticket({ id: 1002, number: 1002 })];
    renderList();
    await screen.findAllByTestId("ticket-row");
    expect(screen.getByLabelText("Rated 4 out of 5")).toBeInTheDocument();
    expect(screen.getAllByLabelText(/^Rated/)).toHaveLength(1);
  });

  it("starts from the filters in the address", async () => {
    renderList("/tickets?status=Open&priority=High&sort=subject&direction=asc");
    await screen.findAllByTestId("ticket-row");
    const url = calls.find((c) => c.startsWith("GET /api/tickets"))!;
    expect(url).toContain("status=Open");
    expect(url).toContain("priority=High");
    expect(url).toContain("sort=subject");
    expect(url).toContain("direction=asc");
  });

  it("refetches when a filter changes", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findAllByTestId("ticket-row");
    await user.selectOptions(screen.getByLabelText("Status"), "Solved");
    await waitFor(() => expect(calls.some((c) => c.includes("status=Solved"))).toBe(true));
    await user.selectOptions(screen.getByLabelText("Assignee"), "unassigned");
    await waitFor(() => expect(calls.some((c) => c.includes("assignee=unassigned"))).toBe(true));
  });

  it("searches after typing", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findAllByTestId("ticket-row");
    await user.type(screen.getByLabelText("Search"), "printer");
    await waitFor(() => expect(calls.some((c) => c.includes("q=printer"))).toBe(true));
  });

  it("sorts when a column heading is clicked, and reverses on a second click", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findAllByTestId("ticket-row");
    await user.click(screen.getByRole("button", { name: /Subject/ }));
    await waitFor(() => expect(calls.some((c) => c.includes("sort=subject") && c.includes("direction=asc"))).toBe(true));
    await user.click(screen.getByRole("button", { name: /Subject/ }));
    await waitFor(() => expect(calls.some((c) => c.includes("sort=subject") && c.includes("direction=desc"))).toBe(true));
  });

  it("shows an empty message and can clear filters", async () => {
    tickets = [];
    renderList("/tickets?q=nothing");
    expect(await screen.findByText("No tickets match.")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Clear filters" }).length).toBeGreaterThan(0);
  });

  it("adds a ticket for a customer and shows it", async () => {
    const user = userEvent.setup();
    renderList();
    await screen.findAllByTestId("ticket-row");
    await user.click(screen.getByRole("button", { name: "New ticket" }));
    const dialog = await screen.findByRole("dialog");

    await user.click(within(dialog).getByRole("button", { name: "Add ticket" }));
    expect(within(dialog).getByRole("alert")).toHaveTextContent("Choose the customer");

    await user.selectOptions(within(dialog).getByLabelText("Organization"), "10");
    expect(within(dialog).getByLabelText("Customer")).toHaveValue("100");
    await user.type(within(dialog).getByLabelText("Subject"), "Card reader offline");
    await user.type(within(dialog).getByLabelText("What the customer wrote"), "It shows an error.");
    await user.selectOptions(within(dialog).getByLabelText("Priority"), "Urgent");
    await user.click(within(dialog).getByRole("button", { name: "Add ticket" }));

    expect(await screen.findByText("Card reader offline")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Ticket #1003 added.");
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const post = (fetch as unknown as ReturnType<typeof vi.fn>).mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(post![1].body)).toMatchObject({ contact_id: 100, priority: "Urgent", assignee_id: null });
  });

  it("shows the time left on each target and filters to breached tickets", async () => {
    const user = userEvent.setup();
    renderList();
    const rows = await screen.findAllByTestId("ticket-row");
    expect(within(rows[0]).getAllByText(/left$/).length).toBe(2);
    await user.selectOptions(screen.getByLabelText("SLA"), "breached");
    await waitFor(() => expect(calls.some((c) => c.includes("sla=breached"))).toBe(true));
  });
});
