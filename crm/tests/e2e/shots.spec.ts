// Screenshot pass for visual review: SHOTS=payments npx playwright test shots --project=desktop
import { test } from "@playwright/test";
import { resetData, admin } from "./helpers";
test.skip(!process.env.SHOTS, "set SHOTS to take review screenshots");
const pages = (process.env.SHOTS ?? "").split(",");

test("review screenshots", async ({ page }, info) => {
  const owner = await resetData(); const a = admin();
  const mk = async (name: string, handle: string, pct: number, sales: number[][]) => {
    const c = (await a.from("creators").insert({ owner_id: owner, name, handle, followers: 50000 + sales.length * 9000 }).select("id").single()).data!.id;
    const d = (await a.from("deals").insert({ owner_id: owner, creator_id: c, name: `${name.split(" ")[0]}'s course`, share_pct: pct, status: "live" }).select("id").single()).data!.id;
    for (const [g, f, r] of sales) await a.from("sales").insert({ owner_id: owner, creator_id: c, deal_id: d, source: "whop", external_id: `p_${Math.random()}`, gross_cents: g, fees_cents: f, refunded_cents: r, status: r ? "partially_refunded" : "paid", share_pct: pct, occurred_at: new Date(Date.now() - Math.random() * 20 * 864e5).toISOString() });
    return c;
  };
  const c1 = await mk("Maya Fit", "mayafit", 25, [[9700, 970, 0], [19700, 1970, 0], [4900, 490, 4900 / 2]]);
  await mk("Leo Lifts", "leolifts", 30, [[29700, 2970, 0]]);
  await a.from("creator_payments").insert({ owner_id: owner, creator_id: c1, amount_cents: 2000, method: "Whop payout" });
  await a.from("expenses").insert({ owner_id: owner, payee: "Closer Sam", category: "closer", amount_cents: 4500 });
  await a.from("activities").insert([{ owner_id: owner, creator_id: c1, type: "sale.created", title: "New Whop sale", detail: "Maya Fit · your share $24.25", amount_cents: 8730 }, { owner_id: owner, creator_id: c1, type: "dm.sent", title: "DM sent", detail: "Maya Fit" }]);
  for (const p of pages) for (const tab of p === "payments" ? ["owed", "sales"] : [""]) {
    await page.goto(`/${p === "dashboard" ? "" : p}${tab ? `?tab=${tab}` : ""}`);
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: `test-results/shots/${info.project.name}-${p}${tab ? "-" + tab : ""}.png`, fullPage: true });
  }
});
