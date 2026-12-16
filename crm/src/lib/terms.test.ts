import { describe, expect, it } from "vitest";
import { addMonths, trailingMonthlyShare, buyoutCents, dealTerms } from "./terms";

describe("deal terms", () => {
  it("adds months and clamps to month end", () => {
    expect(addMonths("2026-01-31", 1)).toBe("2026-02-28");
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-12-16", 12)).toBe("2027-12-16");
    expect(addMonths("2026-05-15", 0)).toBe("2026-05-15");
  });
  it("averages the last 90 days of counted shares, half up", () => {
    const now = new Date("2026-12-16T12:00:00Z");
    const s = (days: number, cents: number, status = "paid") => ({ occurred_at: new Date(now.getTime() - days * 86400000).toISOString(), share_cents: cents, status });
    expect(trailingMonthlyShare([s(1, 100), s(30, 100), s(60, 101)], now)).toBe(100); // 301/3 = 100.33
    expect(trailingMonthlyShare([s(1, 2)], now)).toBe(1); // 0.67 -> 1
    expect(trailingMonthlyShare([s(1, 1)], now)).toBe(0); // 0.33 -> 0
    expect(trailingMonthlyShare([s(1, 3, "refunded"), s(2, 3, "disputed"), s(91, 300)], now)).toBe(0);
    expect(trailingMonthlyShare([s(1, 3, "partially_refunded")], now)).toBe(1);
    for (let n = 0; n < 50; n++) expect(trailingMonthlyShare([s(1, n)], now)).toBe(Math.round(n / 3)); // n/3 never lands on .5
  });
  it("buyout = multiple × monthly share, half up", () => {
    expect(buyoutCents(10000, 3)).toBe(30000);
    expect(buyoutCents(333, 2.5)).toBe(833); // 832.5 -> 833
    expect(buyoutCents(0, 3)).toBe(0);
  });
  it("works out dates against today", () => {
    const t = dealTerms({ buyout_multiple: 3, buyout_after_months: 12, noncompete_months: 6, started_on: "2026-01-10", ended_on: null, status: "live" }, 5000, "2026-12-16");
    expect(t).toMatchObject({ buyout: 15000, opensOn: "2027-01-10", buyoutOpen: false, noncompeteEnds: null, noncompeteActive: false });
    const e = dealTerms({ buyout_multiple: 3, buyout_after_months: 12, noncompete_months: 6, started_on: "2025-01-10", ended_on: "2026-10-01", status: "ended" }, 0, "2026-12-16");
    expect(e).toMatchObject({ buyoutOpen: true, noncompeteEnds: "2027-04-01", noncompeteActive: true });
    expect(dealTerms({ buyout_multiple: 3, buyout_after_months: 12, noncompete_months: 6, started_on: null, ended_on: null, status: "building" }, 0, "2026-12-16").opensOn).toBeNull();
  });
});
