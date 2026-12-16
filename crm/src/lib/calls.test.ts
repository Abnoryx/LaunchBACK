import { describe, it, expect } from "vitest";
import { showRate, needsOutcome } from "./calls";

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
