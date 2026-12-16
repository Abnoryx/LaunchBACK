import { describe, expect, it } from "vitest";
import { freeze, lastMonth, monthBounds, statementDm, monthLabel } from "./statements";

describe("statements", () => {
  it("finds last month in the workspace timezone", () => {
    expect(lastMonth(new Date("2026-12-01T03:00:00Z"), "America/New_York")).toBe("2026-10-01"); // still Nov 30 in New York
    expect(lastMonth(new Date("2026-12-01T03:00:00Z"), "Asia/Calcutta")).toBe("2026-11-01");
    expect(lastMonth(new Date("2027-01-15T12:00:00Z"), "UTC")).toBe("2026-12-01");
  });
  it("month bounds follow the timezone", () => {
    const b = monthBounds("2026-11-01", "America/New_York");
    expect(b.start.toISOString()).toBe("2026-11-01T04:00:00.000Z"); // EDT
    expect(b.end.toISOString()).toBe("2026-12-01T05:00:00.000Z"); // EST
    expect(monthBounds("2026-12-01", "UTC").end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });
  it("freezes the month: opening, share, received, closing", () => {
    const sale = (id: string, at: string, share: number, status = "paid") => ({ id, occurred_at: at, status, gross_cents: share * 5, net_cents: share * 4, share_cents: share });
    const f = freeze("2026-11-01", "UTC", [
      sale("old", "2026-10-31T23:59:59Z", 1000), sale("a", "2026-11-01T00:00:00Z", 500), sale("b", "2026-11-30T23:59:59Z", 250),
      sale("disp", "2026-11-10T00:00:00Z", 999, "disputed"), sale("ref", "2026-11-10T00:00:00Z", 999, "refunded"), sale("next", "2026-12-01T00:00:00Z", 77),
    ], [{ received_on: "2026-10-15", amount_cents: 400 }, { received_on: "2026-11-30", amount_cents: 1000 }, { received_on: "2026-12-01", amount_cents: 5 }]);
    expect(f).toEqual({ sales_count: 2, gross_cents: 3750, net_cents: 3000, share_cents: 750, received_cents: 1000, opening_cents: 600, closing_cents: 350, sale_ids: ["a", "b"] });
  });
  it("writes a short DM", () => {
    const money = (c: number) => `$${(c / 100).toFixed(2)}`;
    expect(monthLabel("2026-11-01")).toBe("November 2026");
    expect(statementDm({ period: "2026-11-01", sales_count: 1, net_cents: 1000, share_cents: 250, received_cents: 0, closing_cents: 250, buyout_cents: 0 }, "25%", money))
      .toBe("November 2026 statement\n1 sale, $10.00 net. My share (25%): $2.50.\nPaid this month: $0.00. Balance due: $2.50.");
    expect(statementDm({ period: "2026-11-01", sales_count: 0, net_cents: 0, share_cents: 0, received_cents: 500, closing_cents: -500, buyout_cents: 900 }, "", money)).toContain("You're $5.00 in credit.\nBuyout price today: $9.00.");
  });
});
