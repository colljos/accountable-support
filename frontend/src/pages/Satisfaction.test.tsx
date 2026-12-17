import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Satisfaction } from "../api";
import SatisfactionPage from "./Satisfaction";

let state: Satisfaction;
let posted: unknown;

function satisfaction(overrides: Partial<Satisfaction> = {}): Satisfaction {
  return {
    number: 1005,
    subject: "Printer offline",
    status: "Solved",
    solved: true,
    solved_at: "2026-06-01T10:00:00+00:00",
    customer_name: "Sam Carter",
    organization_name: "Harbor & Pine",
    link: "/satisfaction/1005",
    rating: null,
    ...overrides,
  };
}

beforeEach(() => {
  posted = null;
  state = satisfaction();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === "POST") {
        posted = JSON.parse(init.body as string);
        const body = posted as { score: number; comment: string };
        state = satisfaction({ rating: { score: body.score, comment: body.comment || null, created_at: "2026-06-01T12:00:00+00:00" } });
        return Response.json(state, { status: 201 });
      }
      return Response.json(state);
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

function renderPage() {
  return render(
    <MemoryRouter initialEntries={["/satisfaction/1005"]}>
      <Routes>
        <Route path="/satisfaction/:number" element={<SatisfactionPage />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("Satisfaction page", () => {
  it("takes a rating and a comment", async () => {
    const user = userEvent.setup();
    renderPage();
    expect(await screen.findByText(/Hello Sam/)).toBeInTheDocument();
    await user.click(screen.getByRole("radio", { name: /^5/ }));
    await user.type(screen.getByLabelText("Comment"), "Great");
    await user.click(screen.getByRole("button", { name: "Send rating" }));
    expect(await screen.findByText("Thank you for your feedback")).toBeInTheDocument();
    expect(posted).toEqual({ score: 5, comment: "Great" });
    expect(screen.getByText("5 out of 5")).toBeInTheDocument();
  });

  it("asks for a rating before sending", async () => {
    const user = userEvent.setup();
    renderPage();
    await user.click(await screen.findByRole("button", { name: "Send rating" }));
    expect(screen.getByRole("alert")).toHaveTextContent("Choose a rating");
    expect(posted).toBeNull();
  });

  it("says when the ticket is not solved", async () => {
    state = satisfaction({ solved: false, status: "Open" });
    renderPage();
    expect(await screen.findByText("This ticket is not solved yet")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send rating" })).toBeNull();
  });

  it("shows an earlier rating instead of the form", async () => {
    state = satisfaction({ rating: { score: 3, comment: "Okay", created_at: "2026-06-01T12:00:00+00:00" } });
    renderPage();
    expect(await screen.findByText("You have already rated this answer")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("Okay")).toBeInTheDocument());
  });
});
