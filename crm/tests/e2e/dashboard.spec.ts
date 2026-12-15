import { test, expect } from "@playwright/test";
import { resetData, admin, stageId } from "./helpers";

const daysAgo = (n: number) => new Date(Date.now() - n * 864e5).toISOString();
const dayStr = (n: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York" }).format(new Date(Date.now() - n * 864e5));

test("dashboard: empty state", async ({ page }) => {
  await resetData();
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect(page.getByText("No money in this period yet")).toBeVisible();
  await expect(page.getByText("— vs previous 30 days").first()).toBeVisible();
  await expect(page.getByText(/No creators yet/)).toBeVisible();
  await expect(page.getByText(/Nothing yet\./)).toBeVisible();
});

test("dashboard: KPIs equal fixtures, deltas, ranges, table view, live rail", async ({ page }) => {
  const owner = await resetData(); const a = admin();
  const ins = async (t: string, rows: object | object[]) => { const { error } = await a.from(t).insert(rows); expect(error).toBeNull(); };
  const c1 = (await a.from("creators").insert({ owner_id: owner, name: "Ava Abs", handle: "avaabs", source_tool: "Airtable", stage_id: await stageId("Closed") }).select("id").single()).data!.id;
  const c2 = (await a.from("creators").insert({ owner_id: owner, name: "Ben Bulk", handle: "benbulk", stage_id: await stageId("Outreach Sent") }).select("id").single()).data!.id;
  await ins("deals", { owner_id: owner, creator_id: c1, name: "Abs Plan", share_pct: 30, status: "live" });
  await ins("sales", [
    { owner_id: owner, creator_id: c1, gross_cents: 10000, fees_cents: 1000, share_pct: 30, status: "paid", occurred_at: daysAgo(2) },              // net 90, share 27 (current)
    { owner_id: owner, creator_id: c1, gross_cents: 5000, fees_cents: 1000, share_pct: 30, status: "disputed", occurred_at: daysAgo(3) }, // excluded
    { owner_id: owner, creator_id: c1, gross_cents: 5000, fees_cents: 0, share_pct: 25, status: "paid", occurred_at: daysAgo(40) },                                // net 50, share 12.50 (previous)
  ]);
  await ins("creator_payments", [{ owner_id: owner, creator_id: c1, amount_cents: 1000, received_on: dayStr(1) }, { owner_id: owner, creator_id: c1, amount_cents: 500, received_on: dayStr(45) }]);
  await ins("activities", [
    { owner_id: owner, creator_id: c1, type: "dm.sent", title: "DM sent", detail: null }, { owner_id: owner, creator_id: c2, type: "dm.sent", title: "DM sent", detail: null },
    { owner_id: owner, creator_id: c1, type: "lead.closed", title: "Closed", detail: "Ava Abs" },
  ]);
  await ins("tasks", [{ owner_id: owner, creator_id: c2, title: "Nudge Ben", due_at: daysAgo(1) }, { owner_id: owner, creator_id: c2, title: "Later", due_at: daysAgo(-3) }]);

  await page.goto("/");
  const tile = (name: string) => page.locator("div", { has: page.getByText(name, { exact: true }) }).filter({ has: page.locator(".headline-sm") }).last();
  await expect(tile("Creator sales (net)")).toContainText("$90.00");
  await expect(tile("Creator sales (net)")).toContainText("+80% vs previous 30 days");
  await expect(tile("You earned")).toContainText("$27.00");
  await expect(tile("You earned")).toContainText("+116%");
  await expect(tile("Received")).toContainText("$10.00");
  await expect(tile("Received")).toContainText("+100%");
  await expect(tile("Owed now")).toContainText("$24.50");   // 27 + 12.50 − 15
  await expect(tile("Owed now")).toContainText("1 creator");
  await expect(tile("Close rate")).toContainText("50%");
  await expect(tile("Close rate")).toContainText("—");
  await expect(tile("Follow-ups due")).toContainText("1");
  await expect(tile("Follow-ups due")).toContainText("1 overdue");

  // recent creators table
  const row = page.getByRole("row", { name: /Ava Abs/ });
  await expect(row.getByText("30%")).toBeVisible();
  await expect(row.getByText("Airtable")).toBeVisible();

  // table view of the chart
  await page.getByRole("button", { name: "Show table" }).click();
  await expect(page.getByRole("cell", { name: "$27.00" }).first()).toBeVisible();

  // ranges
  await page.getByRole("link", { name: "All", exact: true }).click();
  await expect(page).toHaveURL(/range=all/);
  await expect(tile("Creator sales (net)")).toContainText("$140.00");
  await page.getByRole("link", { name: "7d", exact: true }).click();
  await expect(tile("Creator sales (net)")).toContainText("$90.00");
  await expect(tile("Creator sales (net)")).toContainText("— vs previous 7 days");

  // live rail picks up new activity within one poll
  await ins("activities", { owner_id: owner, creator_id: c2, type: "lead.created", title: "New lead", detail: "Polled In" });
  await expect(page.getByText("Polled In")).toBeVisible({ timeout: 20000 });
});

test("activity API rejects signed-out requests", async ({ playwright }) => {
  const ctx = await playwright.request.newContext({ baseURL: "http://127.0.0.1:3100", storageState: { cookies: [], origins: [] } });
  const res = await ctx.get("/api/activity");
  expect(res.status(), await res.text()).toBe(401);
});
