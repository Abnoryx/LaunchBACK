import { expect, it } from "vitest";
import { profitRows } from "./profit";

it("profit = received − expenses per creator, per hour rounded to the cent", () => {
  const rows = profitRows(
    [{ creator_id: "a", earned_cents: 50000, received_cents: 30000 }, { creator_id: "b", earned_cents: 0, received_cents: 0 }, { creator_id: "c", earned_cents: 100, received_cents: 0 }],
    [{ creator_id: "a", amount_cents: 10000 }, { creator_id: "a", amount_cents: 1 }, { creator_id: null, amount_cents: 999 }, { creator_id: "d", amount_cents: 500 }],
    [{ creator_id: "a", hours_logged: 2.5 }, { creator_id: "a", hours_logged: 0.5 }, { creator_id: "e", hours_logged: 0 }],
  );
  expect(rows.map((r) => r.creator_id)).toEqual(["a", "c", "d"]); // b (nothing) and e (0 hours, no money) are left out
  expect(rows[0]).toEqual({ creator_id: "a", earned: 50000, received: 30000, expenses: 10001, hours: 3, profit: 19999, perHour: 6666 });
  expect(rows[2]).toMatchObject({ profit: -500, perHour: null });
});
