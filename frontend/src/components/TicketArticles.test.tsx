import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import type { ArticleSummary } from "../api";
import TicketArticles from "./TicketArticles";

const article = (id: number, title: string): ArticleSummary => ({
  id,
  title,
  category: "Networks",
  snippet: "",
  created_at: "",
  updated_at: "",
  ticket_count: 0,
});

let linked: ArticleSummary[];
let calls: string[];

beforeEach(() => {
  linked = [article(1, "Wi-Fi keeps dropping")];
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (url.startsWith("/api/articles"))
        return Response.json({ articles: [article(1, "Wi-Fi keeps dropping"), article(2, "Slow connection")], total: 2, categories: [] });
      if (init?.method === "POST") linked = [...linked, article(2, "Slow connection")];
      if (init?.method === "DELETE") linked = linked.filter((a) => a.id !== 1);
      return Response.json({ articles: linked });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

const renderIt = () =>
  render(
    <MemoryRouter>
      <TicketArticles ticketId={1001} />
    </MemoryRouter>,
  );

describe("TicketArticles", () => {
  it("shows the articles linked to the ticket", async () => {
    renderIt();
    expect(await screen.findByText("Wi-Fi keeps dropping")).toBeInTheDocument();
    expect(calls[0]).toBe("GET /api/tickets/1001/articles");
  });

  it("searches and links another article", async () => {
    const user = userEvent.setup();
    renderIt();
    await screen.findByText("Wi-Fi keeps dropping");
    await user.click(screen.getByRole("button", { name: "Link an article" }));
    const results = await screen.findAllByTestId("article-result");
    expect(within(results[0]).getByText("Linked")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Link Slow connection" }));
    await waitFor(() => expect(screen.getAllByTestId("ticket-article")).toHaveLength(2));
    expect(calls).toContain("POST /api/tickets/1001/articles");
  });

  it("unlinks an article", async () => {
    const user = userEvent.setup();
    renderIt();
    await screen.findByText("Wi-Fi keeps dropping");
    await user.click(screen.getByRole("button", { name: "Unlink Wi-Fi keeps dropping" }));
    expect(await screen.findByText("No articles linked yet.")).toBeInTheDocument();
    expect(calls).toContain("DELETE /api/tickets/1001/articles/1");
  });
});
