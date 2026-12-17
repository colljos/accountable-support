import { duration, fullDate, ticketNumber, timeAgo } from "./format";

const now = new Date("2026-06-01T12:00:00Z");

describe("timeAgo", () => {
  it("describes recent times", () => {
    expect(timeAgo("2026-06-01T11:59:40Z", now)).toBe("just now");
    expect(timeAgo("2026-06-01T11:30:00Z", now)).toBe("30 minutes ago");
    expect(timeAgo("2026-06-01T09:00:00Z", now)).toBe("3 hours ago");
  });

  it("describes older times", () => {
    expect(timeAgo("2026-05-30T12:00:00Z", now)).toBe("2 days ago");
    expect(timeAgo("2026-05-18T12:00:00Z", now)).toBe("2 weeks ago");
    expect(timeAgo("2026-03-01T12:00:00Z", now)).toBe("3 months ago");
  });
});

describe("other formatting", () => {
  it("formats ticket numbers", () => {
    expect(ticketNumber(1042)).toBe("#1042");
  });

  it("formats full dates", () => {
    expect(fullDate("2026-06-01T12:00:00Z")).toContain("2026");
  });
});

describe("duration", () => {
  it("formats days, hours and minutes", () => {
    expect(duration(3 * 86400 + 2 * 3600)).toBe("3d 2h");
    expect(duration(-(4 * 3600 + 600))).toBe("4h 10m");
    expect(duration(35 * 60)).toBe("35m");
    expect(duration(20)).toBe("under a minute");
  });
});
