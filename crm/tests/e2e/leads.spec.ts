import { test, expect } from "@playwright/test";
import { resetData, admin } from "./helpers";

test.beforeEach(async () => { await resetData(); });

test("leads: empty state, validation, create, dedupe, edit, search", async ({ page }) => {
  await page.goto("/leads");
  await expect(page.getByText("No leads yet")).toBeVisible();
  await page.getByRole("button", { name: "New lead" }).first().click();
  const dlg = page.getByRole("dialog");
  await dlg.getByRole("button", { name: "Add lead" }).click();
  await expect(dlg.getByText("Name is required")).toBeVisible();
  await dlg.getByLabel("Name *").fill("Maya Fit");
  await dlg.getByLabel("Handle").fill("@Maya.Fit");
  await dlg.getByLabel("Engagement rate (%)").fill("150");
  await dlg.getByRole("button", { name: "Add lead" }).click();
  await expect(dlg.getByText("Engagement rate must be between 0 and 100")).toBeVisible();
  await dlg.getByLabel("Engagement rate (%)").fill("4.2");
  await dlg.getByLabel("Followers").fill("37,400");
  await dlg.getByRole("button", { name: "Add lead" }).click();
  await expect(page).toHaveURL(/\/leads\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { name: "Maya Fit" })).toBeVisible();
  await expect(page.getByText("@maya.fit", { exact: false }).first()).toBeVisible();
  await expect(page.getByText("4.2%")).toBeVisible();
  await expect(page.getByText("37.4K")).toBeVisible();

  // dedupe
  await page.goto("/leads");
  await page.getByRole("button", { name: "New lead" }).first().click();
  await page.getByRole("dialog").getByLabel("Name *").fill("Other");
  await page.getByRole("dialog").getByLabel("Handle").fill("maya.fit");
  await page.getByRole("dialog").getByRole("button", { name: "Add lead" }).click();
  await expect(page.getByRole("dialog").getByText("A lead with this handle already exists.")).toBeVisible();
  await page.keyboard.press("Escape");

  // search
  await page.getByLabel("Search leads").fill("zzz");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByText("No leads match")).toBeVisible();
  await page.getByLabel("Search leads").fill("@maya");
  await page.getByRole("button", { name: "Apply" }).click();
  await expect(page.getByRole("link", { name: /Maya Fit/ }).first()).toBeVisible();
});

test("pipeline: menu move to Outreach Sent creates an auto follow-up; Log DM; close", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "New lead" }).click();
  await page.getByRole("dialog").getByLabel("Name *").fill("Jordan Lift");
  await page.getByRole("dialog").getByRole("button", { name: "Add lead" }).click();
  await expect(page.getByRole("heading", { name: "Jordan Lift" })).toBeVisible();
  await page.goto("/pipeline");
  const card = page.getByRole("listitem").filter({ hasText: "Jordan Lift" }).last();
  await card.getByRole("button", { name: "Move Jordan Lift" }).click();
  await page.getByRole("menuitem", { name: "Outreach Sent" }).click();
  await expect(page.getByRole("listitem", { name: /Outreach Sent, 1 leads/ })).toBeVisible();
  await expect(page.getByRole("listitem", { name: /Outreach Sent/ }).getByText(/Follow up in/)).toBeVisible();
  const { data: tasks } = await admin().from("tasks").select("auto, done_at");
  expect(tasks).toEqual([{ auto: true, done_at: null }]);

  // drag to Interested
  await page.getByRole("listitem").filter({ hasText: "Jordan Lift" }).last().dragTo(page.getByRole("listitem", { name: /^Interested/ }));
  await expect(page.getByRole("listitem", { name: /^Interested, 1 leads/ })).toBeVisible();

  // lead detail: log DM keeps exactly one open follow-up, close completes it
  await page.getByRole("link", { name: /Jordan Lift/ }).click();
  await page.getByRole("button", { name: "Log DM" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Log DM" }).click();
  await expect(page.getByText("DM sent").first()).toBeVisible();
  await page.getByRole("button", { name: /Stage: Interested/ }).click();
  await page.getByRole("menuitem", { name: "Closed" }).click();
  await expect(page.getByRole("button", { name: /Stage: Closed/ })).toBeVisible();
  const { data: after } = await admin().from("tasks").select("done_at");
  expect(after!.every((t) => t.done_at)).toBe(true);
  await expect(page.getByText("Closed", { exact: true }).first()).toBeVisible();
});
