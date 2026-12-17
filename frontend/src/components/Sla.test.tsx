import { render, screen } from "@testing-library/react";
import type { SlaClock as Clock } from "../api";
import { SlaSummary, clockView } from "./Sla";

const NOW = Date.parse("2026-06-01T12:00:00Z");

function clock(overrides: Partial<Clock> & { due: string }): Clock {
  const { due, ...rest } = overrides;
  return { target_seconds: 8 * 3600, due_at: due, done_at: null, seconds_left: 0, state: "on_track", ...rest };
}

describe("clockView", () => {
  it("shows time left on a running clock", () => {
    expect(clockView(clock({ due: "2026-06-01T14:10:00Z" }), NOW)).toEqual({ state: "on_track", text: "2h 10m left" });
  });
  it("marks a clock in its last quarter as due soon", () => {
    expect(clockView(clock({ due: "2026-06-01T13:30:00Z" }), NOW)).toEqual({ state: "due_soon", text: "1h 30m left" });
  });
  it("flags a clock past its target as breached", () => {
    expect(clockView(clock({ due: "2026-06-01T11:00:00Z" }), NOW)).toEqual({ state: "breached", text: "1h late" });
  });
  it("stops counting once the target is done", () => {
    const met = clock({ due: "2026-06-01T10:00:00Z", done_at: "2026-06-01T09:00:00Z" });
    expect(clockView(met, NOW)).toEqual({ state: "met", text: "Met" });
    const late = clock({ due: "2026-06-01T10:00:00Z", done_at: "2026-06-01T10:30:00Z" });
    expect(clockView(late, NOW)).toEqual({ state: "breached", text: "Missed by 30m" });
  });
});

describe("SlaSummary", () => {
  it("shows the reply and solve clocks", () => {
    const due = new Date(Date.now() + 3 * 3600e3).toISOString();
    const sla = {
      reply: clock({ due }),
      solve: clock({ due: new Date(Date.now() - 3600e3).toISOString() }),
      state: "breached" as const,
    };
    render(<SlaSummary sla={sla} />);
    expect(screen.getByText("Reply")).toBeInTheDocument();
    expect(screen.getByText(/late$/)).toBeInTheDocument();
    expect(screen.getByText(/left$/)).toBeInTheDocument();
  });
});
