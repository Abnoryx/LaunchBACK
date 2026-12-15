import { describe, expect, it } from "vitest";
import { zonedDayBounds, localInputToIso, isoToLocalInput, isRealDate } from "./dates";
it("NY day bounds in winter (UTC-5)", () => {
  const { start, end } = zonedDayBounds(new Date("2026-12-15T03:00:00Z"), "America/New_York");
  expect(start.toISOString()).toBe("2026-12-14T05:00:00.000Z");
  expect(end.toISOString()).toBe("2026-12-15T05:00:00.000Z");
});
it("DST spring-forward day is 23h", () => {
  const { start, end } = zonedDayBounds(new Date("2026-03-08T12:00:00Z"), "America/New_York");
  expect((end.getTime() - start.getTime()) / 3600000).toBe(23);
});
it("local input round trip", () => {
  const iso = localInputToIso("2026-12-20T09:30", "America/New_York")!;
  expect(iso).toBe("2026-12-20T14:30:00.000Z");
  expect(isoToLocalInput(iso, "America/New_York")).toBe("2026-12-20T09:30");
});

describe("invalid dates are refused, not rolled over", () => {
  it.each(["2026-13-45T99:99", "2026-02-30T10:00", "2026-12-15T24:00", "2026-12-15T10:60"])("localInputToIso(%s) is null", (v) => expect(localInputToIso(v, "America/New_York")).toBeNull());
  it("real dates", () => { expect(isRealDate("2028-02-29")).toBe(true); expect(isRealDate("2026-02-29")).toBe(false); expect(isRealDate("2026-02-31")).toBe(false); expect(isRealDate("2026-12-15")).toBe(true); expect(isRealDate("15/12/2026")).toBe(false); });
});

it("a sale added for a day lands on that day in far-east and far-west timezones (noon local)", () => {
  expect(localInputToIso("2026-12-16T12:00", "Pacific/Kiritimati")).toBe("2026-12-15T22:00:00.000Z");
  expect(localInputToIso("2026-12-15T12:00", "Pacific/Pago_Pago")).toBe("2026-12-15T23:00:00.000Z");
});
