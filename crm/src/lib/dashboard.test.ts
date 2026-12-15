import { describe, it, expect } from "vitest";
import { parseRange, periodBounds, delta, localDay, bucketKey, bucketKeys, unitFor, closeRate } from "./dashboard";

describe("dashboard helpers", () => {
  it("parses ranges with a 30-day default", () => {
    expect(parseRange("7")).toBe("7"); expect(parseRange("all")).toBe("all");
    expect(parseRange("13")).toBe("30"); expect(parseRange(undefined)).toBe("30");
  });
  it("period bounds are local midnights in the workspace timezone", () => {
    const now = new Date("2026-12-15T03:00:00Z"); // still Dec 14 in New York
    const { start, prevStart } = periodBounds("7", now, "America/New_York");
    expect(start!.toISOString()).toBe("2026-12-08T05:00:00.000Z");
    expect(prevStart!.toISOString()).toBe("2026-12-01T05:00:00.000Z");
    expect(periodBounds("all", now, "UTC")).toEqual({ start: null, prevStart: null });
  });
  it("delta is null when the previous period is empty", () => {
    expect(delta(5, 0)).toBeNull(); expect(delta(5, null)).toBeNull(); expect(delta(15, 10)).toBeCloseTo(0.5);
  });
  it("buckets by local day, Monday weeks and months", () => {
    expect(localDay("2026-12-15T03:00:00Z", "America/New_York")).toBe("2026-12-14");
    expect(bucketKey("2026-12-14", "week")).toBe("2026-12-14"); // Monday
    expect(bucketKey("2026-12-20", "week")).toBe("2026-12-14"); // Sunday
    expect(bucketKey("2026-12-20", "month")).toBe("2026-12-01");
    expect(bucketKeys("2026-12-09", "2026-12-15", "day")).toHaveLength(7);
    expect(bucketKeys("2026-11-16", "2026-12-15", "week")).toEqual(["2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"]);
    expect(bucketKeys("2026-01-31", "2026-03-02", "month")).toEqual(["2026-01-01", "2026-02-01", "2026-03-01"]);
    expect(unitFor("all", 400)).toBe("month"); expect(unitFor("90", 90)).toBe("week");
  });
});

describe("closeRate", () => {
  const dm = (c: string) => ({ type: "dm.sent", creator_id: c }), won = (c: string) => ({ type: "lead.closed", creator_id: c });
  it("is null with no DMs", () => expect(closeRate([won("a")])).toBeNull());
  it("ignores closes of leads you didn't DM in the period (never above 100%)", () => expect(closeRate([dm("a"), won("a"), won("b")])).toBe(1));
  it("counts each creator once", () => expect(closeRate([dm("a"), dm("a"), dm("b"), won("a"), won("a")])).toBe(0.5));
});
