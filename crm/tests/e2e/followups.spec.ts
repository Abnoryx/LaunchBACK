import { test, expect } from "@playwright/test";
import { resetData, admin } from "./helpers";

const h = (n: number) => new Date(Date.now() + n * 3600e3).toISOString();

test("follow-ups: groups, add with validation, edit, snooze, complete, badge, done view", async ({ page }) => {
  const owner = await resetData(); const a = admin();
  const c = (await a.from("creators").insert({ owner_id: owner, name: "Tia Tone", handle: "tiatone" }).select("id").single()).data!.id;
  // NY local midnight bounds for "today"
  const nyNow = new Date(new Date().toLocaleString("en-US", { timeZone: "America/New_York" }));
  const hoursLeftToday = 24 - nyNow.getHours() - nyNow.getMinutes() / 60;
  await a.from("tasks").insert([
    { owner_id: owner, creator_id: c, title: "Overdue nudge", due_at: h(-30) },
    { owner_id: owner, creator_id: c, title: "Later today", due_at: h(Math.min(hoursLeftToday - 0.05, 0.02)) },
    { owner_id: owner, creator_id: c, title: "Next week check", due_at: h(24 * 6) },
  ]);

  await page.goto("/follow-ups");
  const sec = (n: string) => page.getByRole("region", { name: n });
  await expect(sec("Overdue")).toContainText("Overdue nudge");
  await expect(sec("Today")).toContainText("Later today");
  await expect(sec("Upcoming")).toContainText("Next week check");
  const badge = page.getByRole("link", { name: /^Follow-ups/ }).first();
  await expect(badge).toContainText("2");

  // add with validation
  await page.getByRole("button", { name: "Follow-up", exact: false }).first().click();
  const dlg = page.getByRole("dialog");
  await dlg.getByLabel("What to do *").fill("");
  await dlg.getByRole("button", { name: /Add|Save/ }).last().click();
  await expect(dlg.getByRole("alert").first()).toBeVisible();
  await dlg.getByLabel("What to do *").fill("Send price sheet");
  await dlg.getByLabel("Lead").selectOption({ label: "Tia Tone" });
  await dlg.getByRole("button", { name: /Add|Save/ }).last().click();
  await expect(dlg).toBeHidden();
  await expect(sec("Upcoming")).toContainText("Send price sheet");

  // edit
  await sec("Upcoming").getByRole("listitem").filter({ hasText: "Send price sheet" }).getByRole("button", { name: "Edit follow-up" }).click();
  await page.getByRole("dialog").getByLabel("What to do *").fill("Send price sheet v2");
  await page.getByRole("dialog").getByRole("button", { name: "Save" }).click();
  await expect(sec("Upcoming")).toContainText("Send price sheet v2");

  // snooze overdue by 1 day -> upcoming, badge drops to 1
  await page.getByRole("button", { name: 'Snooze "Overdue nudge"' }).click();
  await page.getByRole("menuitem", { name: "Snooze 1 day" }).click();
  await expect(sec("Upcoming")).toContainText("Overdue nudge");
  await expect(sec("Overdue")).toHaveCount(0);
  await expect(badge).toContainText("1");

  // complete -> moves to done, badge gone
  await page.getByRole("button", { name: 'Complete "Later today"' }).click();
  await expect(sec("Today")).toHaveCount(0);
  await expect(badge.getByText(/^\d+$/)).toHaveCount(0);
  await page.getByRole("link", { name: "Done", exact: true }).click();
  await expect(page.getByText("Later today")).toBeVisible();
  await page.getByRole("button", { name: 'Mark "Later today" not done' }).click();
  await expect(page.getByText("Nothing completed yet")).toBeVisible();
});

test("follow-ups: empty state and timezone setting changes what 'today' means", async ({ page }) => {
  const owner = await resetData(); const a = admin();
  await page.goto("/follow-ups");
  await expect(page.getByText("All caught up")).toBeVisible();
  // due 2h ago: overdue anywhere; due in 23h: "today" only where the local day still has 23h+ left
  await a.from("settings").update({ timezone: "Pacific/Kiritimati" }).eq("owner_id", owner);
  const kiriHour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "Pacific/Kiritimati", hour: "numeric", hourCycle: "h23" }).format(new Date()));
  await a.from("tasks").insert({ owner_id: owner, title: "TZ check", due_at: h(23.5 - kiriHour - 0.6) });
  await page.reload();
  await expect(page.getByRole("region", { name: kiriHour <= 22 ? "Today" : "Overdue" })).toContainText("TZ check");
});
