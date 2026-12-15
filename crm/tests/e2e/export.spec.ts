import { test, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resetData, admin, stageId } from "./helpers";
import { parseCsv } from "../../src/lib/csv";

test("CSV export: leads button downloads, money exports match, formulas neutralised, signed-out 401, unknown 404", async ({ page, request, playwright, baseURL }) => {
  const owner = await resetData(); const a = admin();
  const c = (await a.from("creators").insert({ owner_id: owner, name: "=Evil, \"Ex\"", handle: "exporter", followers: 1200, engagement_rate: 0.0425, stage_id: await stageId("Interested"), notes: "line1\nline2" }).select("id").single()).data!.id;
  await a.from("sales").insert({ owner_id: owner, creator_id: c, gross_cents: 10000, fees_cents: 1000, tax_cents: 0, refunded_cents: 0, status: "paid", share_pct: 25, source: "manual", occurred_at: "2026-12-01T15:00:00Z" });
  await a.from("creator_payments").insert({ owner_id: owner, creator_id: c, amount_cents: 1500, received_on: "2026-12-03", method: "Whop" });
  await a.from("expenses").insert({ owner_id: owner, payee: "Closer Cal", category: "closer", amount_cents: 700, paid_on: "2026-12-04" });

  await page.goto("/leads");
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Export CSV" }).click()]);
  expect(dl.suggestedFilename()).toMatch(/^launchback-leads-\d{4}-\d{2}-\d{2}\.csv$/);
  const leads = parseCsv(await readFile((await dl.path())!, "utf8"));
  expect(leads).toHaveLength(1);
  expect(leads[0]).toMatchObject({ Name: "'=Evil, \"Ex\"", Handle: "exporter", Stage: "Interested", Followers: "1200", "Engagement %": "4.25", Notes: "line1\nline2" });

  const get = async (k: string) => parseCsv(await (await request.get(`/api/export/${k}`)).text());
  expect(await get("sales")).toEqual([expect.objectContaining({ Date: "2026-12-01", Creator: "'=Evil, \"Ex\"", Gross: "100.00", Fees: "10.00", Net: "90.00", "Share %": "25", "Your share": "22.50", Status: "paid" })]);
  expect(await get("received")).toEqual([expect.objectContaining({ Date: "2026-12-03", Amount: "15.00", Method: "Whop" })]);
  expect(await get("expenses")).toEqual([expect.objectContaining({ "Paid to": "Closer Cal", Category: "closer", Amount: "7.00", Creator: "" })]);
  expect((await request.get("/api/export/secrets")).status()).toBe(404);

  await page.goto("/payments?tab=expenses");
  await expect(page.getByRole("link", { name: "Export CSV" })).toHaveAttribute("href", "/api/export/expenses");
  await page.goto("/payments");
  await expect(page.getByRole("link", { name: "Export sales" })).toHaveAttribute("href", "/api/export/sales");

  const anon = await playwright.request.newContext({ baseURL, storageState: { cookies: [], origins: [] } });
  expect((await anon.get("/api/export/leads", { maxRedirects: 0 })).status()).toBe(401);
  await anon.dispose();
});
