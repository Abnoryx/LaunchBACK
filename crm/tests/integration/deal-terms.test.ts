import { afterAll, beforeAll, expect, it } from "vitest";
import { admin, resetData } from "../e2e/helpers";

let owner = "", creator = "";
beforeAll(async () => {
  owner = await resetData();
  creator = (await admin().from("creators").insert({ owner_id: owner, name: "Terms Test", handle: "terms_test" }).select("id").single()).data!.id;
});
afterAll(async () => { await resetData(); });

it("new deals get the default terms and ended_on is stamped, kept and cleared by status", async () => {
  const a = admin();
  const d = (await a.from("deals").insert({ owner_id: owner, creator_id: creator, name: "P", share_pct: 25 }).select("*").single()).data!;
  expect([d.rate_tier, Number(d.buyout_multiple), d.buyout_after_months, d.noncompete_months, d.ended_on]).toEqual(["custom", 3, 12, 6, null]);
  const ended = (await a.from("deals").update({ status: "ended" }).eq("id", d.id).select("ended_on").single()).data!;
  expect(ended.ended_on).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  // editing other fields keeps the date; setting one explicitly works
  expect((await a.from("deals").update({ name: "P2" }).eq("id", d.id).select("ended_on").single()).data!.ended_on).toBe(ended.ended_on);
  expect((await a.from("deals").update({ ended_on: "2026-01-02" }).eq("id", d.id).select("ended_on").single()).data!.ended_on).toBe("2026-01-02");
  expect((await a.from("deals").update({ status: "live" }).eq("id", d.id).select("ended_on").single()).data!.ended_on).toBeNull();
});

it("rejects out-of-range terms", async () => {
  const a = admin();
  for (const bad of [{ buyout_multiple: 21 }, { buyout_after_months: -1 }, { noncompete_months: 61 }, { rate_tier: "vip" }])
    expect((await a.from("deals").insert({ owner_id: owner, creator_id: creator, name: "X", share_pct: 25, ...bad })).error).not.toBeNull();
});
