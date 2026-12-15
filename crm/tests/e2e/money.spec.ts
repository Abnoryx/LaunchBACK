import { test, expect } from "@playwright/test";
import { resetData, admin, stageId } from "./helpers";

test.beforeEach(async () => { await resetData(); });

test("deals: validation, create with mark-closed, share warning, delete blocked by sales", async ({ page }) => {
  const owner = await resetData();
  const c = (await admin().from("creators").insert({ owner_id: owner, name: "Lena Lift", handle: "lenalift", stage_id: await stageId("Interested") }).select("id").single()).data!.id;
  await page.goto("/deals");
  await expect(page.getByText("No deals yet")).toBeVisible();
  await page.getByRole("button", { name: "New deal" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByRole("button", { name: "Create deal" }).click();
  await expect(dlg.getByText("Pick a creator")).toBeVisible();
  await dlg.getByLabel("Creator *").selectOption({ label: "Lena Lift" });
  await dlg.getByLabel("Product name *").fill("Glute Guide");
  await dlg.getByLabel("Your share (%) *").fill("35");
  await expect(dlg.getByText("Outside your usual 20–30%")).toBeVisible();
  await dlg.getByLabel("Your share (%) *").fill("30");
  await dlg.getByLabel("Whop product ids").fill("bad_id");
  await dlg.getByRole("button", { name: "Create deal" }).click();
  await expect(dlg.getByText(/prod_/).first()).toBeVisible();
  await dlg.getByLabel("Whop product ids").fill("prod_GLUTE1");
  await dlg.getByRole("button", { name: "Create deal" }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByText("Glute Guide")).toBeVisible();
  await expect(page.getByText("30%").first()).toBeVisible();
  const { data: cr } = await admin().from("creators").select("stages(kind)").eq("id", c).single();
  expect((cr!.stages as unknown as { kind: string }).kind).toBe("won");

  // a sale makes the deal undeletable
  const deal = (await admin().from("deals").select("id").eq("creator_id", c).single()).data!.id;
  await admin().from("sales").insert({ owner_id: owner, creator_id: c, deal_id: deal, gross_cents: 5000, share_pct: 30 });
  await page.reload();
  await page.getByRole("button", { name: "Edit Glute Guide" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByRole("dialog").getByText(/ended/)).toBeVisible();
});

test("payments: sale -> owed -> record payment -> expenses don't touch owed", async ({ page }) => {
  const owner = await resetData();
  const c = (await admin().from("creators").insert({ owner_id: owner, name: "Nora Nutrition", handle: "noranutri" }).select("id").single()).data!.id;
  await admin().from("deals").insert({ owner_id: owner, creator_id: c, name: "Meal Plan", share_pct: 20, status: "live" });

  await page.goto("/payments");
  await expect(page.getByText("Nothing owed yet")).toBeVisible();
  await page.getByRole("link", { name: "Creator sales" }).click();
  await expect(page.getByText("No sales yet")).toBeVisible();

  await page.getByRole("button", { name: "Add sale" }).click();
  const dlg = page.getByRole("dialog");
  await dlg.getByRole("button", { name: "Add sale" }).click();
  await expect(dlg.getByText("Pick a creator")).toBeVisible();
  await dlg.getByLabel("Creator *").selectOption({ label: "Nora Nutrition" });
  await dlg.getByLabel("Sale amount *").fill("abc");
  await dlg.getByRole("button", { name: "Add sale" }).click();
  await expect(dlg.getByText(/positive amount/)).toBeVisible();
  await dlg.getByLabel("Sale amount *").fill("200");
  await dlg.getByLabel("Platform fees").fill("250");
  await dlg.getByRole("button", { name: "Add sale" }).click();
  await expect(dlg.getByText("Fees + tax can't exceed the sale")).toBeVisible();
  await dlg.getByLabel("Platform fees").fill("20");
  await dlg.getByLabel("Refunded").fill("30");
  await dlg.getByRole("button", { name: "Add sale" }).click();
  await expect(dlg).toBeHidden();
  // net 150, share 20% = 30
  const row = page.getByRole("row", { name: /Nora Nutrition/ });
  await expect(row.getByText("$150.00")).toBeVisible();
  await expect(row.getByRole("cell", { name: "$30.00 20%" })).toBeVisible();
  await expect(row.getByText("Part refund")).toBeVisible();

  await page.getByRole("link", { name: "Owed to you" }).click();
  const owed = page.getByRole("row", { name: /Nora Nutrition/ });
  await expect(owed.getByText("$30.00").last()).toBeVisible();
  await owed.getByRole("button", { name: "Record" }).click();
  const pd = page.getByRole("dialog");
  await expect(pd.getByLabel("Amount *")).toHaveValue("30.00");
  await pd.getByLabel("Amount *").fill("12.50");
  await pd.getByRole("button", { name: "Save payment" }).click();
  await expect(pd).toBeHidden();
  await expect(page.getByRole("row", { name: /Nora Nutrition/ }).getByText("$17.50")).toBeVisible();

  await page.getByRole("link", { name: "Expenses" }).click();
  await page.getByRole("button", { name: "Add expense" }).click();
  const ed = page.getByRole("dialog");
  await ed.getByLabel("Paid to *").fill("Closer Sam");
  await ed.getByLabel("Amount *").fill("15");
  await ed.getByRole("button", { name: "Add expense" }).click();
  await expect(ed).toBeHidden();
  await expect(page.getByText("Closer commission")).toBeVisible();
  await page.getByRole("link", { name: "Owed to you" }).click();
  await expect(page.getByRole("row", { name: /Nora Nutrition/ }).getByText("$17.50")).toBeVisible();

  // delete the payment -> owed back to 30
  await page.getByRole("link", { name: "Received" }).click();
  await page.getByRole("button", { name: /Delete payment/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click();
  await expect(page.getByText("No payments recorded")).toBeVisible();
});

test("payments: unassigned Whop sale can be assigned to a deal", async ({ page }) => {
  const owner = await resetData();
  const c = (await admin().from("creators").insert({ owner_id: owner, name: "Ivy Yoga", handle: "ivyyoga" }).select("id").single()).data!.id;
  await admin().from("deals").insert({ owner_id: owner, creator_id: c, name: "Flow Course", share_pct: 30, status: "live" });
  await admin().from("sales").insert({ owner_id: owner, creator_id: c, source: "whop", external_id: "pay_e2e", gross_cents: 10000, fees_cents: 1000, share_pct: 25 });
  await page.goto("/payments?tab=sales");
  await page.getByRole("link", { name: "Needs a deal (1)" }).click();
  await page.getByLabel("Assign deal").filter({ visible: true }).selectOption({ label: "Flow Course (30%)" });
  // assigned sale leaves the queue, and its share is re-snapshotted at the deal's 30%
  await expect(page.getByText("No sales match")).toBeVisible();
  await expect(page.getByRole("link", { name: /Needs a deal/ })).toHaveCount(0);
  await page.goto("/payments?tab=sales");
  await expect(page.getByRole("row", { name: /Ivy Yoga/ }).getByRole("cell", { name: "$27.00 30%" })).toBeVisible();
});
