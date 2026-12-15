import { describe, expect, it } from "vitest";
import { toCents, netCents, shareCents, formatMoney } from "./money";

describe("toCents", () => {
  it.each([
    ["10.00", 1000], ["10", 1000], ["$1,234.5", 123450], ["0.005", 1], ["0.004", 0], [12.34, 1234], ["  7 ", 700],
  ])("%s -> %s", (i, o) => expect(toCents(i)).toBe(o));
  it.each(["", "-5", "abc", "1.2.3", null, undefined])("rejects %s", (i) => expect(toCents(i as string)).toBeNull());
});

describe("share maths (net after fees, tax and refunds)", () => {
  it("net never negative", () => expect(netCents({ gross: 1000, fees: 600, tax: 300, refunded: 500 })).toBe(0));
  it("25% of $97 minus Whop fee", () => {
    const net = netCents({ gross: 9700, fees: 330 }); // $93.70
    expect(shareCents(net, 25)).toBe(2343); // 2342.5 -> half up
  });
  it("fractional pct", () => expect(shareCents(10000, 22.5)).toBe(2250));
  it("0% and 100%", () => { expect(shareCents(999, 0)).toBe(0); expect(shareCents(999, 100)).toBe(999); });
});

it("formats", () => {
  expect(formatMoney(123456)).toBe("$1,234.56");
  expect(formatMoney(4200000, "USD", { compact: true })).toBe("$42K");
});
