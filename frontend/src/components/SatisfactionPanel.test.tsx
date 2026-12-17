import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import SatisfactionPanel from "./SatisfactionPanel";

function respond(data: object) {
  vi.stubGlobal("fetch", vi.fn(async () => Response.json(data)));
}

const base = { number: 1005, subject: "x", status: "Solved", solved: true, solved_at: null, customer_name: "A B", organization_name: "O", link: "/satisfaction/1005" };

afterEach(() => vi.unstubAllGlobals());

describe("SatisfactionPanel", () => {
  it("shows the link while the ticket is unrated", async () => {
    respond({ ...base, rating: null });
    render(<SatisfactionPanel number={1005} />);
    expect(await screen.findByRole("link")).toHaveAttribute("href", "/satisfaction/1005");
  });

  it("shows the rating and comment", async () => {
    respond({ ...base, rating: { score: 2, comment: "Slow", created_at: "2026-06-01T12:00:00+00:00" } });
    render(<SatisfactionPanel number={1005} />);
    expect(await screen.findByText("Slow")).toBeInTheDocument();
    expect(screen.getByText("2/5")).toBeInTheDocument();
  });

  it("shows nothing for a ticket that is not solved", async () => {
    respond({ ...base, status: "Open", solved: false, rating: null });
    const { container } = render(<SatisfactionPanel number={1005} />);
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });
});
