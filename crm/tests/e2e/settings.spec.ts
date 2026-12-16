import { test, expect, type Page } from "@playwright/test";
import { resetData, admin, stageId } from "./helpers";

const PAT = "patMockValid0000.mock0000000000000000000000", WRONG = "patMockWrong0000.mock0000000000000000000000", BASE = "appMockBase000001";
const card = (page: Page, name: string) => page.locator(`#${name}`);

test("settings: business validation + save, stages add/edit/move/delete rules", async ({ page }) => {
  const owner = await resetData(); const a = admin();
  await page.goto("/settings");
  const biz = card(page, "business");
  await biz.getByLabel("Business name").fill("");
  await biz.getByLabel("Currency").fill("u$");
  await biz.getByLabel("Default share %").fill("150");
  await biz.getByLabel("Follow-up after (days)").fill("0");
  await biz.getByRole("button", { name: "Save" }).click();
  await expect(biz.getByText("Enter a name")).toBeVisible();
  await expect(biz.getByText("Use a 3-letter code like USD")).toBeVisible();
  await expect(biz.getByText("0 to 100")).toBeVisible();
  await expect(biz.getByText("1 to 60")).toBeVisible();
  await expect(biz.getByLabel("Currency")).toHaveValue("u$"); // input kept after the error

  await biz.getByLabel("Business name").fill("Shadow Op Test");
  await biz.getByLabel("Currency").fill("eur");
  await biz.getByLabel("Timezone").selectOption("Europe/London");
  await biz.getByLabel("Default share %").fill("22.5");
  await biz.getByLabel("Follow-up after (days)").fill("5");
  await biz.getByRole("button", { name: "Save" }).click();
  await expect(biz.getByText("Saved.")).toBeVisible();
  const s = (await a.from("settings").select("*").eq("owner_id", owner).single()).data!;
  expect([s.business_name, s.currency, s.timezone, Number(s.default_share_pct), s.followup_days]).toEqual(["Shadow Op Test", "EUR", "Europe/London", 22.5, 5]);
  await page.reload();
  await expect(card(page, "business").getByLabel("Currency")).toHaveValue("EUR");

  // stages
  const st = card(page, "stages");
  await st.getByRole("button", { name: "Add stage" }).click();
  let dlg = page.getByRole("dialog");
  await dlg.getByLabel("Name").fill("Lead Found");
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(dlg.getByText("Already used")).toBeVisible();
  await dlg.getByLabel("Name").fill("Warm Lead");
  await dlg.getByLabel(/Add a follow-up reminder/).check();
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(dlg).toBeHidden();
  await expect(st.getByText("Warm Lead")).toBeVisible();
  const items = () => st.getByRole("listitem");
  await expect(items().last()).toContainText("Warm Lead");
  await expect(items().last()).toContainText("auto follow-up");

  await st.getByRole("button", { name: "Move Warm Lead up" }).click();
  await expect(items().nth(-2)).toContainText("Warm Lead");
  await expect(st.getByRole("button", { name: "Move Manual Check up" })).toBeDisabled();

  await st.getByRole("button", { name: "Edit Warm Lead" }).click();
  dlg = page.getByRole("dialog");
  await dlg.getByLabel("Name").fill("Warm");
  await dlg.getByLabel("Type").selectOption("lost");
  await dlg.getByRole("button", { name: "Save" }).click();
  await expect(st.getByText("Warm", { exact: true })).toBeVisible();

  // a stage in use can't be deleted
  await a.from("creators").insert({ owner_id: owner, name: "Stuck Stan", stage_id: await stageId("Lead Found") });
  await page.reload();
  await card(page, "stages").getByRole("button", { name: "Delete Lead Found" }).click();
  await expect(card(page, "stages").getByText("Move its 1 creator to another stage first.")).toBeVisible();
  await card(page, "stages").getByRole("button", { name: "Delete Warm" }).click();
  await expect(card(page, "stages").getByText("Warm", { exact: true })).toHaveCount(0);
  expect((await a.from("stages").select("id").eq("owner_id", owner)).data).toHaveLength(9);
});

test("settings: Whop webhook setup and secret", async ({ page }) => {
  const owner = await resetData(); const a = admin();
  await page.goto("/settings");
  await expect(card(page, "whop").getByText("Add a creator first")).toBeVisible();
  await a.from("creators").insert({ owner_id: owner, name: "Wendy Whop" });
  await page.reload();
  const w = card(page, "whop");
  await expect(w.getByText("No webhooks yet.")).toBeVisible();
  await w.getByRole("button", { name: "Add webhook" }).click();
  await expect(w.getByText("Pick a creator", { exact: true }).last()).toBeVisible();
  await w.getByLabel("Creator").selectOption({ label: "Wendy Whop" });
  await w.getByRole("button", { name: "Add webhook" }).click();
  const ep = w.getByRole("region", { name: "Webhook Whop for Wendy Whop" });
  await expect(ep.getByText("Needs its secret")).toBeVisible();
  const id = (await a.from("whop_endpoints").select("id").eq("owner_id", owner).single()).data!.id;
  await expect(ep.locator("code")).toHaveText(new RegExp(`/api/webhooks/whop/${id}$`));

  await ep.getByLabel("Signing secret").fill("not-a-secret");
  await ep.getByRole("button", { name: "Save secret" }).click();
  await expect(ep.getByText(/Copy it from Whop/)).toBeVisible();
  await ep.getByLabel("Signing secret").fill("ws_mocksecret1234567890");
  await ep.getByRole("button", { name: "Save secret" }).click();
  await expect(ep.getByText("Ready, no events yet")).toBeVisible();
  expect(await page.content()).not.toContain("ws_mocksecret1234567890");
  const sec = (await a.from("secrets").select("value_enc").eq("owner_id", owner).eq("name", `whop:${id}`).single()).data!;
  expect(sec.value_enc).not.toContain("mocksecret");

  page.once("dialog", (d) => d.accept());
  await ep.getByRole("button", { name: "Delete webhook for Wendy Whop" }).click();
  await expect(w.getByText("No webhooks yet.")).toBeVisible();
  expect((await a.from("secrets").select("name").eq("owner_id", owner).eq("name", `whop:${id}`)).data).toHaveLength(0);
});

test("settings: Airtable import (bad input, wrong token, import, safe re-run) and CSV", async ({ page }) => {
  const owner = await resetData(); const a = admin();
  await page.goto("/settings#import");
  const imp = card(page, "import");
  await imp.getByRole("button", { name: "Save" }).click();
  await expect(imp.getByText("Starts with app")).toBeVisible();
  await expect(imp.getByText(/Paste a personal access token/)).toBeVisible();

  // token with the right shape but refused by Airtable
  await imp.getByLabel("Personal access token").fill(WRONG);
  await imp.getByLabel("Base ID or URL").fill(`https://airtable.com/${BASE}/tblX/viwY`);
  await imp.getByRole("button", { name: "Save" }).click();
  await expect(imp.getByText(`Connected to ${BASE}`)).toBeVisible();
  await imp.getByRole("button", { name: "Sync now" }).click();
  await expect(imp.getByText(/Airtable refused the token/)).toBeVisible();

  await imp.getByLabel("Replace token (optional)").fill(PAT);
  await imp.getByRole("button", { name: "Save" }).click();
  await expect(imp.getByText("Airtable saved.")).toBeVisible();
  await imp.getByRole("button", { name: "Sync now" }).click();
  await expect(imp.getByText("Import done: 3 new, 0 updated, 1 skipped (no name).")).toBeVisible();
  await expect(imp.getByText("Qualified Leads: 3 · Manual Check: 2")).toBeVisible();
  await expect(imp.getByText("Table not found, skipped: Disqualified & Rejected")).toBeVisible();
  expect(await page.content()).not.toContain(PAT);

  const { data: rows } = await a.from("creators").select("name, handle, followers, engagement_rate, stages(name)").eq("owner_id", owner).order("name");
  expect(rows!.map((r) => [r.name, r.handle, (r.stages as unknown as { name: string }).name])).toEqual([
    ["Ava Airtable", "ava.at", "Interested"], ["Ben Base", "benbase", "Warm Lead"], ["Cara Check", "cara.check", "Manual Check"]]);
  expect(Number(rows![0].engagement_rate)).toBeCloseTo(0.042);

  // Airtable's stage names become pipeline stages
  expect((await a.from("stages").select("kind").eq("owner_id", owner).eq("name", "Warm Lead").single()).data?.kind).toBe("open");

  // move Ava on in launchback only, re-sync: nothing duplicated, Airtable's stage wins
  await a.from("creators").update({ stage_id: await stageId("Closed") }).eq("owner_id", owner).eq("handle", "ava.at");
  await imp.getByRole("button", { name: "Sync now" }).click();
  await expect(imp.getByText("Import done: 0 new, 3 updated, 1 skipped (no name).")).toBeVisible();
  const { data: again } = await a.from("creators").select("name, stages(name)").eq("owner_id", owner).eq("handle", "ava.at");
  expect(again).toHaveLength(1);
  expect((again![0].stages as unknown as { name: string }).name).toBe("Interested");
  await page.goto("/leads");
  await expect(page.getByText("Cara Check").first()).toBeVisible();

  // CSV
  await page.goto("/settings#import");
  const csv = card(page, "import").getByRole("region", { name: "CSV file" });
  await csv.getByRole("button", { name: "Import CSV" }).click();
  await expect(csv.getByText("Pick a table", { exact: true }).last()).toBeVisible();
  await csv.getByLabel("Exported from").selectOption("Disqualified & Rejected");
  await csv.getByRole("button", { name: "Import CSV" }).click();
  await expect(csv.getByText("Choose a CSV file", { exact: true })).toBeVisible();
  await csv.getByLabel("CSV file").setInputFiles({ name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("hello") });
  await csv.getByRole("button", { name: "Import CSV" }).click();
  await expect(csv.getByText("Export the table as CSV")).toBeVisible();
  await csv.getByLabel("CSV file").setInputFiles({ name: "big.csv", mimeType: "text/csv", buffer: Buffer.alloc(5 * 1024 * 1024 + 10, "a") });
  await csv.getByRole("button", { name: "Import CSV" }).click();
  await expect(csv.getByText("Max 5 MB")).toBeVisible();
  await csv.getByLabel("CSV file").setInputFiles({ name: "x.csv", mimeType: "text/csv", buffer: Buffer.from("Colour,Size\nred,big\n") });
  await csv.getByRole("button", { name: "Import CSV" }).click();
  await expect(csv.getByText(/doesn't look like an export of a lead table/)).toBeVisible();
  const body = "﻿Creator Name,Handle,Followers,Engagement Rate,Disqualified-Rejected,Reason\r\n" +
    "Dan Drop,@dandrop,\"1,200\",3.1%,Rejected,\"Not a fit, \"\"too small\"\"\"\r\nBen Base,benbase,8100,,Disqualified,dupe\r\n";
  await csv.getByLabel("CSV file").setInputFiles({ name: "dq.csv", mimeType: "text/csv", buffer: Buffer.from(body) });
  await csv.getByRole("button", { name: "Import CSV" }).click();
  await expect(csv.getByText("Import done: 1 new, 1 updated.")).toBeVisible();
  const dan = (await a.from("creators").select("followers, engagement_rate, lost_reason, stages(name)").eq("owner_id", owner).eq("handle", "dandrop").single()).data!;
  expect([dan.followers, Number(dan.engagement_rate), dan.lost_reason, (dan.stages as unknown as { name: string }).name]).toEqual([1200, 0.031, 'Not a fit, "too small"', "Rejected"]);
  // Ben matched by handle: data refreshed, his stage kept
  expect(((await a.from("creators").select("stages(name)").eq("handle", "benbase").single()).data!.stages as unknown as { name: string }).name).toBe("Warm Lead");

  // activity logged, then disconnect removes the token
  await page.goto("/");
  await expect(page.getByText("Imported from Airtable").first()).toBeVisible();
  await page.goto("/settings#import");
  await card(page, "import").getByRole("button", { name: "Disconnect" }).click();
  await expect(card(page, "import").getByLabel("Personal access token")).toBeVisible();
  expect((await a.from("secrets").select("name").eq("owner_id", owner).eq("name", "airtable")).data).toHaveLength(0);
});
