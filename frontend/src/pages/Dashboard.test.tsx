import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, vi } from "vitest";
import type { Dashboard as DashboardData } from "../api";
import { formatHours } from "../format";
import Dashboard from "./Dashboard";

const data: DashboardData = {
  summary: { tickets: 150, open: 40, median_first_reply_hours: 2.5, median_solve_hours: 30, breaches: 12, satisfaction_average: null },
  volume_by_week: [{ week: "2026-05-04", created: 12, solved: 9 }],
  response_by_priority: [{ priority: "Low", first_reply_hours: 3, solve_hours: 40 }],
  breaches_by_week: [{ week: "2026-05-04", first_reply: 2, solve: 1 }],
  breaches_by_priority: [],
  satisfaction_by_week: [],
};

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify(data))));
});
afterEach(() => vi.unstubAllGlobals());

test("shows the summary and every chart", async () => {
  render(<Dashboard />);
  expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
  expect(screen.getByText("150")).toBeInTheDocument();
  expect(screen.getByText("2.5 h")).toBeInTheDocument();
  expect(screen.getByText("12")).toBeInTheDocument();
  for (const name of [
    "Ticket volume by week",
    "Median response time by priority",
    "SLA breaches by week",
    "Satisfaction over time",
  ])
    expect(screen.getByRole("region", { name })).toBeInTheDocument();
  expect(screen.getByText(/No ratings yet/)).toBeInTheDocument();
});

test("formats hours", () => {
  expect(formatHours(0.5)).toBe("30 min");
  expect(formatHours(6.54)).toBe("6.5 h");
  expect(formatHours(72)).toBe("3 days");
  expect(formatHours(null)).toBe("No data");
});
