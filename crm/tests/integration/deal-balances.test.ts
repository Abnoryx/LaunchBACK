import { it, expect, beforeAll } from "vitest";
import { admin, resetData } from "../e2e/helpers";

let owner = "", maya = "", leo = "", dealA = "", dealB = "", dealLeo = "";

beforeAll(async () => {
  owner = await resetData();
  const a = admin();
  maya = (await a.from("creators").insert({ owner_id: owner, name: "Maya", handle: "maya_bal" }).select("id").single()).data!.id;
  leo = (await a.from("creators").insert({ owner_id: owner, name: "Leo", handle: "leo_bal" }).select("id").single()).data!.id;
  dealA = (await a.from("deals").insert({ owner_id: owner, creator_id: maya, name: "Course", share_pct: 25, status: "live" }).select("id").single()).data!.id;
  dealB = (await a.from("deals").insert({ owner_id: owner, creator_id: maya, name: "Coaching", share_pct: 30, status: "live" }).select("id").single()).data!.id;
  dealLeo = (await a.from("deals").insert({ owner_id: owner, creator_id: leo, name: "Ebook", share_pct: 20, status: "live" }).select("id").single()).data!.id;
  const sale = (deal_id: string, gross: number) => ({ owner_id: owner, creator_id: maya, deal_id, source: "manual", occurred_at: "2026-12-10T12:00:00Z", currency: "USD", gross_cents: gross, share_pct: deal_id === dealA ? 25 : 30 });
  expect((await a.from("sales").insert([sale(dealA, 10000), sale(dealB, 5000)])).error).toBeNull(); // shares 2500 + 1500
  expect((await a.from("creator_payments").insert([
    { owner_id: owner, creator_id: maya, deal_id: dealA, amount_cents: 1000, received_on: "2026-12-11" },
    { owner_id: owner, creator_id: maya, deal_id: null, amount_cents: 2000, received_on: "2026-12-12" },
  ])).error).toBeNull();
});

it("a payment with no deal lowers what the creator owes, not any one deal", async () => {
  const a = admin();
  const { data: c } = await a.from("creator_balances").select("earned_cents, received_cents, owed_cents").eq("creator_id", maya).single();
  expect(c).toEqual({ earned_cents: 4000, received_cents: 3000, owed_cents: 1000 });
  const { data: d } = await a.from("deal_balances").select("deal_id, earned_cents, received_cents").in("deal_id", [dealA, dealB]);
  const by = new Map((d ?? []).map((r) => [r.deal_id, r]));
  expect(by.get(dealA)).toMatchObject({ earned_cents: 2500, received_cents: 1000 });
  expect(by.get(dealB)).toMatchObject({ earned_cents: 1500, received_cents: 0 });
});

it("refuses a payment, sale or expense tagged to another creator's deal", async () => {
  const a = admin();
  const p = await a.from("creator_payments").insert({ owner_id: owner, creator_id: maya, deal_id: dealLeo, amount_cents: 500, received_on: "2026-12-12" });
  expect(p.error?.message).toMatch(/another creator/);
  const s = await a.from("sales").insert({ owner_id: owner, creator_id: maya, deal_id: dealLeo, source: "manual", occurred_at: "2026-12-10T12:00:00Z", currency: "USD", gross_cents: 100, share_pct: 20 });
  expect(s.error?.message).toMatch(/another creator/);
  const e = await a.from("expenses").insert({ owner_id: owner, creator_id: maya, deal_id: dealLeo, payee: "Closer", amount_cents: 100, paid_on: "2026-12-12" });
  expect(e.error?.message).toMatch(/another creator/);
});

it("a deal can't move to another creator", async () => {
  const { error } = await admin().from("deals").update({ creator_id: leo }).eq("id", dealA);
  expect(error?.message).toMatch(/cannot move/);
});
