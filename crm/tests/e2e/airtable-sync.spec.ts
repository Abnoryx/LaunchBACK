import { test, expect } from "@playwright/test";
import { resetData, admin, stageId } from "./helpers";

const PAT = "patMockValid0000.mock0000000000000000000000", BASE = "appMockBase000001", MOCK = "http://127.0.0.1:4011";
type Write = { method: string; table: string; rec: string | null; fields: Record<string, unknown> | null };
const writes = async (): Promise<Write[]> => (await fetch(`${MOCK}/__writes`)).json();

test("Airtable two-way: page loads pull Airtable's stage back, CRM edits/moves/new leads/deletes are written to Airtable", async ({ page }) => {
  const owner = await resetData(); const a = admin();
  await page.goto("/settings#import");
  const imp = page.locator("#import");
  await imp.getByLabel("Personal access token").fill(PAT);
  await imp.getByLabel("Base ID or URL").fill(BASE);
  await imp.getByRole("button", { name: "Save" }).click();
  await imp.getByRole("button", { name: "Sync now" }).click();
  await expect(imp.getByText(/Import done: 3 new/)).toBeVisible();
  await fetch(`${MOCK}/__writes`, { method: "DELETE" });

  // changed only in launchback's DB (as if Airtable was stale): the next lead-screen load pulls Airtable's stage back
  await a.from("creators").update({ stage_id: await stageId("Closed") }).eq("owner_id", owner).eq("handle", "ava.at");
  await a.from("settings").update({ airtable_sync_claimed_at: null }).eq("owner_id", owner); // skip the once-a-minute throttle
  await page.goto("/pipeline");
  await expect(page.getByRole("listitem", { name: /^Interested, 1 leads/ })).toBeVisible();

  // move in launchback -> Lead Stage written to the same Qualified Leads record
  const card = page.getByRole("listitem").filter({ hasText: "Ben Base" }).last();
  await card.getByRole("button", { name: "Move Ben Base" }).click();
  await page.getByRole("menuitem", { name: "Outreach Sent" }).click();
  await expect(page.getByRole("listitem", { name: /^Outreach Sent, 1 leads/ })).toBeVisible();
  await expect.poll(writes).toContainEqual({ method: "PATCH", table: "Qualified Leads", rec: "recMockBen000002", fields: { "Lead Stage": "Outreach Sent" } });

  // a Manual Check lead moved to a stage that table can't hold: recreated in Qualified Leads, original record deleted
  await fetch(`${MOCK}/__writes`, { method: "DELETE" });
  await page.getByRole("listitem").filter({ hasText: "Cara Check" }).last().getByRole("button", { name: "Move Cara Check" }).click();
  await page.getByRole("menuitem", { name: "Interested", exact: true }).click();
  await expect.poll(async () => (await writes()).map((w) => [w.method, w.table, w.rec])).toEqual([["POST", "Qualified Leads", null], ["DELETE", "Manual Check", "recMockCara00004"]]);
  expect((await writes())[0].fields).toMatchObject({ "Creator Name": "Cara Check", Handle: "cara.check", "Lead Stage": "Interested" });
  expect((await a.from("creators").select("airtable_table, airtable_id").eq("owner_id", owner).eq("handle", "cara.check").single()).data)
    .toEqual({ airtable_table: "Qualified Leads", airtable_id: expect.stringMatching(/^recMockNew/) });

  // new lead in launchback -> created in Qualified Leads (a computed field like Lead Score is dropped and retried)
  await fetch(`${MOCK}/__writes`, { method: "DELETE" });
  await page.goto("/leads");
  await page.getByRole("button", { name: "New lead" }).click();
  await page.getByRole("dialog").getByLabel("Name *").fill("Nia New");
  await page.getByRole("dialog").getByLabel("Lead score").fill("40");
  await page.getByRole("dialog").getByRole("button", { name: "Add lead" }).click();
  await expect(page.getByRole("heading", { name: "Nia New" })).toBeVisible();
  const [post] = await writes();
  expect(post).toMatchObject({ method: "POST", table: "Qualified Leads", fields: { "Creator Name": "Nia New", "Lead Stage": "Lead Found" } });
  expect(post.fields).not.toHaveProperty("Lead Score");

  // delete in launchback -> deleted in Airtable, so the daily sync doesn't bring it back
  await fetch(`${MOCK}/__writes`, { method: "DELETE" });
  const nia = (await a.from("creators").select("airtable_id").eq("owner_id", owner).eq("name", "Nia New").single()).data!.airtable_id;
  expect(nia).toMatch(/^recMockNew/);
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete lead" }).click();
  await expect(page).toHaveURL(/\/leads$/);
  await expect.poll(writes).toEqual([{ method: "DELETE", table: "Qualified Leads", rec: nia, fields: null }]);
  await resetData();
});
