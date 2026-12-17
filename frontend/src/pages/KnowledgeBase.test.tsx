import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, vi } from "vitest";
import type { Article, ArticleSummary } from "../api";
import KnowledgeBase from "./KnowledgeBase";

const summary = (id: number, title: string, category = "Bookings"): ArticleSummary => ({
  id,
  title,
  category,
  snippet: `About ${title}`,
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  ticket_count: id,
});

let calls: string[];

beforeEach(() => {
  calls = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push(`${init?.method ?? "GET"} ${url}`);
      if (init?.method === "POST") {
        const input = JSON.parse(init.body as string);
        const created: Article = { ...summary(9, input.title, input.category), body: input.body, tickets: [] };
        return Response.json(created, { status: 201 });
      }
      return Response.json({
        articles: [summary(1, "Fixing double bookings"), summary(2, "Wi-Fi keeps dropping", "Networks")],
        total: 2,
        categories: ["Bookings", "Networks"],
      });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

function renderPage(path = "/knowledge") {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/knowledge" element={<KnowledgeBase />} />
        <Route path="/knowledge/:id" element={<p>Article page</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("KnowledgeBase", () => {
  it("shows article cards with category and linked ticket count", async () => {
    renderPage();
    const cards = await screen.findAllByTestId("article-card");
    expect(cards).toHaveLength(2);
    expect(cards[0]).toHaveTextContent("Fixing double bookings");
    expect(cards[0]).toHaveTextContent("Bookings");
    expect(cards[0]).toHaveTextContent("1 ticket");
    expect(screen.getByText("2 articles")).toBeInTheDocument();
  });

  it("starts from the search and category in the address", async () => {
    renderPage("/knowledge?q=wifi&category=Networks");
    await screen.findAllByTestId("article-card");
    expect(calls.find((c) => c.startsWith("GET /api/articles"))).toBe("GET /api/articles?q=wifi&category=Networks");
  });

  it("searches after a pause in typing", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findAllByTestId("article-card");
    await user.type(screen.getByLabelText("Search"), "printer");
    await waitFor(() => expect(calls.some((c) => c.includes("q=printer"))).toBe(true));
  });

  it("adds an article and opens it", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findAllByTestId("article-card");
    await user.click(screen.getByRole("button", { name: "New article" }));
    await user.type(screen.getByLabelText("Title"), "Reset a printer");
    await user.type(screen.getByLabelText("Article"), "Switch it off and on.");
    await user.click(screen.getByRole("button", { name: "Add article" }));
    expect(await screen.findByText("Article page")).toBeInTheDocument();
    const post = calls.find((c) => c.startsWith("POST"));
    expect(post).toBe("POST /api/articles");
  });

  it("asks for a title before saving", async () => {
    const user = userEvent.setup();
    renderPage();
    await screen.findAllByTestId("article-card");
    await user.click(screen.getByRole("button", { name: "New article" }));
    await user.click(screen.getByRole("button", { name: "Add article" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Add a title.");
    expect(calls.some((c) => c.startsWith("POST"))).toBe(false);
  });
});
