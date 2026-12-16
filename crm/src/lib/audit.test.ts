import { expect, it } from "vitest";
import { auditLines, auditName } from "./audit";

it("describes updates field by field, money in units", () => {
  expect(auditLines("update", { share_pct: [25, 30], gross_cents: [1000, 1250], whop_product_ids: [[], ["prod_a"]], notes: ["x", null] }))
    .toEqual(["share pct: 25 → 30", "gross: 10.00 → 12.50", "whop product ids: empty → prod_a", "notes: x → empty"]);
});
it("keeps inserts and deletes short", () => {
  expect(auditLines("insert", { id: "1", name: "Ava", handle: "ava", followers: 900, notes: "long" })).toEqual(["name: Ava", "handle: ava"]);
  expect(auditLines("delete", { amount_cents: 5000 })).toEqual(["amount: 50.00"]);
});
it("names the row", () => {
  expect(auditName({ name: ["Ava", "Ava R."] })).toBe("Ava R.");
  expect(auditName({ payee: "Sam" })).toBe("Sam");
  expect(auditName({ amount_cents: 1 })).toBeNull();
  expect(auditName({ title: "x".repeat(100) })).toHaveLength(78);
});
