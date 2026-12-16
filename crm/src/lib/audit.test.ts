import { expect, it } from "vitest";
import { auditIds, auditLines, auditName } from "./audit";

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
it("shows stage names, local times and never a link's security code", () => {
  const stage = "11111111-1111-4111-8111-111111111111";
  const lines = auditLines("update", {
    stage_id: [stage, "22222222-2222-4222-8222-222222222222"],
    due_at: ["2026-12-16T10:08:00+00:00", null],
    portal_token_hash: [null, "abcdef0123456789"],
  }, { tz: "Asia/Kolkata", names: { [stage]: "Lead Found" } });
  expect(lines).toEqual(["stage: Lead Found → another record", "due at: Dec 16, 2026, 3:38 PM → empty", "creator page link: changed"]);
  expect(lines.join(" ")).not.toContain("abcdef");
});
it("collects ids to name, skipping secrets", () => {
  expect(auditIds([{ stage_id: ["11111111-1111-4111-8111-111111111111", null], portal_token_hash: "33333333-3333-4333-8333-333333333333" }]))
    .toEqual(["11111111-1111-4111-8111-111111111111"]);
});
