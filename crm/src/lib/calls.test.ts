import { describe, it, expect } from "vitest";
import { showRate, needsOutcome, outcomeTooEarly } from "./calls";

describe("showRate", () => {
  it("is null with nothing over", () => expect(showRate([{ status: "scheduled" }, { status: "cancelled" }]).rate).toBeNull());
  it("ignores booked and cancelled calls", () => {
    expect(showRate([{ status: "done" }, { status: "done" }, { status: "no_show" }, { status: "cancelled" }, { status: "scheduled" }])).toEqual({ rate: 67, done: 2, noShow: 1 });
  });
  it("is 100 when all happened", () => expect(showRate([{ status: "done" }]).rate).toBe(100));
});

describe("needsOutcome", () => {
  it("lists only past booked calls", () => {
    const now = Date.parse("2026-12-16T12:00:00Z");
    const r = needsOutcome([
      { status: "scheduled", scheduled_at: "2026-12-16T11:00:00Z" },
      { status: "scheduled", scheduled_at: "2026-12-16T13:00:00Z" },
      { status: "done", scheduled_at: "2026-12-15T11:00:00Z" },
    ], now);
    expect(r).toHaveLength(1);
  });
});

describe("outcomeTooEarly", () => {
  const now = Date.parse("2026-12-16T12:00:00Z");
  it("refuses Happened or No-show for a call still to come", () => {
    expect(outcomeTooEarly("done", "2026-12-17T10:00:00Z", now)).toBe(true);
    expect(outcomeTooEarly("no_show", "2026-12-17T10:00:00Z", now)).toBe(true);
  });
  it("allows them once the time has passed, and any time for Booked or Cancelled", () => {
    expect(outcomeTooEarly("done", "2026-12-16T11:00:00Z", now)).toBe(false);
    expect(outcomeTooEarly("scheduled", "2026-12-17T10:00:00Z", now)).toBe(false);
    expect(outcomeTooEarly("cancelled", "2026-12-17T10:00:00Z", now)).toBe(false);
  });
});
