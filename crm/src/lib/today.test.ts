import { expect, it } from "vitest";
import { lateMoney } from "./today";

it("flags owed money with no payment for 30 days from sales over 30 days old", () => {
  const now = new Date("2026-12-16T12:00:00Z");
  const r = lateMoney(
    [{ creator_id: "a", owed_cents: 500 }, { creator_id: "b", owed_cents: 900 }, { creator_id: "c", owed_cents: 100 }, { creator_id: "d", owed_cents: 0 }, { creator_id: "e", owed_cents: 50 }],
    new Map([["b", "2026-12-01"], ["c", "2026-11-01"]]),
    new Map([["a", "2026-10-01T00:00:00Z"], ["b", "2026-09-01T00:00:00Z"], ["c", "2026-09-01T00:00:00Z"], ["d", "2026-01-01T00:00:00Z"], ["e", "2026-12-10T00:00:00Z"]]),
    "2026-12-16", now);
  expect(r.map((x) => x.creator_id)).toEqual(["a", "c"]); // b paid recently, d owes nothing, e's sales are new
});
