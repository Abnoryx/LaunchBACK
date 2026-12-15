import { expect, it } from "vitest";
import { zonedDayBounds, localInputToIso, isoToLocalInput } from "./dates";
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
